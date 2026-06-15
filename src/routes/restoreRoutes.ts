import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { RecoveryVault, MpcShare, RecoverySession } from '../models';
import SharingService from '../services/sharingService';
import EncryptionManager from '../services/encryptionManager';
import AuditLogger from '../services/auditLogger';
import config from '../config/environment';
import { RestoreRequest } from '../types';

const router = Router();

const normalizeProof = (proof: string): string => proof.replace(/\s+/g, '');

/**
 * POST /api/mpc/restore
 * Restore a credential using 2 or more shares
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { secretId, recoveryProofs } = req.body as RestoreRequest;
    const sessionId = uuidv4();

    const debug = (...args: unknown[]) => {
      if (config.debugRestoreCrypto) {
        console.log('[DEBUG-RESTORE-CRYPTO]', ...args);
      }
    };

    debug('Session started', { sessionId, secretId });

    // Validate input
    if (!secretId || !recoveryProofs || recoveryProofs.length === 0) {
      debug('Input validation failed: missing secretId or recoveryProofs');
      res.status(400).json({ error: 'Missing required fields: secretId, recoveryProofs' });
      return;
    }

    const normalizedProofs = recoveryProofs.map(normalizeProof);
    const uniqueProofs = [...new Set(normalizedProofs)];

    debug('Incoming proofs summary', {
      rawCount: recoveryProofs.length,
      normalizedCount: normalizedProofs.length,
      uniqueCount: uniqueProofs.length,
      proofLengths: normalizedProofs.map((p) => p.length),
      proofPreview: uniqueProofs.map((p) => `${p.slice(0, 12)}...${p.slice(-8)}`),
    });

    // Find vault
    const vault = await RecoveryVault.findOne({
      where: { secretId },
    });

    if (!vault) {
      debug('Vault not found', { secretId });
      await AuditLogger.logRestore(sessionId, secretId, 'unknown', [], false, 'Vault not found');
      res.status(404).json({ error: 'Vault not found' });
      return;
    }

    debug('Vault found', {
      vaultId: vault.vaultId,
      threshold: vault.threshold,
      totalShares: vault.totalShares,
      expiresAt: vault.expiresAt,
    });

    // Check expiration
    if (vault.expiresAt && new Date() > vault.expiresAt) {
      debug('Vault expired', { expiresAt: vault.expiresAt });
      await AuditLogger.logRestore(sessionId, secretId, 'unknown', [], false, 'Vault expired');
      res.status(410).json({ error: 'Vault has expired' });
      return;
    }

    // Validate number of proofs meets threshold
    if (uniqueProofs.length < vault.threshold) {
      debug('Insufficient unique proofs', {
        uniqueProofCount: uniqueProofs.length,
        threshold: vault.threshold,
      });
      await AuditLogger.logRestore(
        sessionId,
        secretId,
        'unknown',
        [],
        false,
        `Insufficient proofs: ${uniqueProofs.length} < ${vault.threshold}`
      );
      res.status(400).json({
        error: `Insufficient recovery proofs: ${uniqueProofs.length} < ${vault.threshold} required`,
      });
      return;
    }

    // Find shares matching the recovery proofs
    debug('Looking up shares by proof', {
      vaultId: vault.vaultId,
      requestedProofs: uniqueProofs.slice(0, vault.threshold).map((p) => `${p.slice(0, 12)}...${p.slice(-8)}`),
      limit: vault.threshold,
    });

    const shares = await MpcShare.findAll({
      where: {
        vaultId: vault.vaultId,
        proofOfValidity: {
          [require('sequelize').Op.in]: uniqueProofs,
        },
      },
      limit: vault.threshold,
    });

    debug('Shares fetched from DB', {
      found: shares.length,
      expected: vault.threshold,
      participants: shares.map((s) => s.participantDid),
      indexes: shares.map((s) => s.shareIndex),
    });

    if (shares.length < vault.threshold) {
      debug('Not enough valid share rows matched by proof', {
        found: shares.length,
        threshold: vault.threshold,
      });
      await AuditLogger.logValidationFailure(
        sessionId,
        secretId,
        'unknown',
        `Could not find ${vault.threshold} valid shares`
      );
      res.status(422).json({
        error: `Could not find required number of valid shares`,
      });
      return;
    }

    // Decrypt shares and collect them
    const decryptedShares: string[] = [];
    const participantList: string[] = [];

    for (const share of shares) {
      try {
        debug('Decrypting share', {
          participant: share.participantDid,
          shareIndex: share.shareIndex,
          encryptedLength: share.encryptedShare.length,
          proofPreview: share.proofOfValidity ? `${share.proofOfValidity.slice(0, 12)}...${share.proofOfValidity.slice(-8)}` : null,
        });

        const decryptedShare = await EncryptionManager.decryptShare(
          share.encryptedShare,
          share.participantDid
        );

        debug('Share decrypted', {
          participant: share.participantDid,
          shareIndex: share.shareIndex,
          decryptedLength: decryptedShare.length,
          decryptedPreview: `${decryptedShare.slice(0, 16)}...`,
        });

        decryptedShares.push(decryptedShare);
        participantList.push(share.participantDid);

        // Validate each share
        const isValid = await SharingService.validateShare(decryptedShare, share.proofOfValidity!);
        debug('Share validation result', {
          participant: share.participantDid,
          shareIndex: share.shareIndex,
          isValid,
        });
        if (!isValid) {
          throw new Error(`Share from ${share.participantDid} failed validation`);
        }
      } catch (error) {
        debug('Share processing failed', {
          participant: share.participantDid,
          shareIndex: share.shareIndex,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        await AuditLogger.logValidationFailure(
          sessionId,
          secretId,
          share.participantDid,
          `Share validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
        res.status(422).json({
          error: 'Share validation failed',
          message: error instanceof Error ? error.message : 'Unknown error',
        });
        return;
      }
    }

    // Reconstruct credential from shares
    let restoredCredential;
    try {
      debug('Reconstructing secret from shares', {
        shareCount: decryptedShares.length,
        participants: participantList,
      });

      restoredCredential = await SharingService.reconstructSecret(decryptedShares);

      debug('Reconstruction succeeded', {
        restoredCredentialKeys:
          restoredCredential && typeof restoredCredential === 'object'
            ? Object.keys(restoredCredential as Record<string, unknown>)
            : [],
      });
    } catch (error) {
      debug('Reconstruction failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      await AuditLogger.logRestore(
        sessionId,
        secretId,
        'unknown',
        participantList,
        false,
        `Reconstruction failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
      res.status(422).json({
        error: 'Failed to reconstruct credential',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
      return;
    }

    // Verify credential hash matches
    const restoredHash = require('crypto')
      .createHash('sha256')
      .update(JSON.stringify(restoredCredential))
      .digest('hex');

    debug('Hash verification', {
      restoredHash,
      expectedHash: vault.credentialHash,
      matches: restoredHash === vault.credentialHash,
    });

    if (restoredHash !== vault.credentialHash) {
      debug('Hash mismatch - restore rejected');
      await AuditLogger.logRestore(
        sessionId,
        secretId,
        'unknown',
        participantList,
        false,
        'Credential hash mismatch - potential tampering detected'
      );
      res.status(422).json({
        error: 'Credential verification failed - hash mismatch',
      });
      return;
    }

    // Update session status
    const session = await RecoverySession.findOne({
      where: { vaultId: vault.vaultId },
      order: [['createdAt', 'DESC']],
    });

    if (session) {
      session.status = 'complete';
      session.sharesProvided = shares.length;
      session.completedAt = new Date();
      await session.save();
    }

    debug('Restore flow completed successfully', {
      sessionId,
      sharesUsed: shares.length,
      participants: participantList,
    });

    // Log successful recovery
    await AuditLogger.logRestore(sessionId, secretId, 'unknown', participantList, true);

    res.status(200).json({
      restoredCredential,
      recoveryAudit: {
        timestamp: new Date().toISOString(),
        participants: participantList,
        status: 'success',
        sharesUsed: shares.length,
        sessionId,
      },
      message: 'Credential successfully restored',
    });
  } catch (error) {
    if (config.debugRestoreCrypto) {
      console.log('[DEBUG-RESTORE-CRYPTO] Unexpected restore error',
        error instanceof Error ? error.message : error
      );
    }
    console.error('Restore error:', error);
    res.status(500).json({
      error: 'Failed to restore credential',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
