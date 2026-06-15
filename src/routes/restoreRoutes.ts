import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { RecoveryVault, MpcShare, RecoverySession } from '../models';
import SharingService from '../services/sharingService';
import EncryptionManager from '../services/encryptionManager';
import AuditLogger from '../services/auditLogger';
import config from '../config/environment';
import { RestoreRequest } from '../types';

const router = Router();

/**
 * POST /api/mpc/restore
 * Restore a credential using 2 or more shares
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { secretId, recoveryProofs } = req.body as RestoreRequest;
    const sessionId = uuidv4();

    // Validate input
    if (!secretId || !recoveryProofs || recoveryProofs.length === 0) {
      res.status(400).json({ error: 'Missing required fields: secretId, recoveryProofs' });
      return;
    }

    // Find vault
    const vault = await RecoveryVault.findOne({
      where: { secretId },
    });

    if (!vault) {
      await AuditLogger.logRestore(sessionId, secretId, 'unknown', [], false, 'Vault not found');
      res.status(404).json({ error: 'Vault not found' });
      return;
    }

    // Check expiration
    if (vault.expiresAt && new Date() > vault.expiresAt) {
      await AuditLogger.logRestore(sessionId, secretId, 'unknown', [], false, 'Vault expired');
      res.status(410).json({ error: 'Vault has expired' });
      return;
    }

    // Validate number of proofs meets threshold
    if (recoveryProofs.length < vault.threshold) {
      await AuditLogger.logRestore(
        sessionId,
        secretId,
        'unknown',
        [],
        false,
        `Insufficient proofs: ${recoveryProofs.length} < ${vault.threshold}`
      );
      res.status(400).json({
        error: `Insufficient recovery proofs: ${recoveryProofs.length} < ${vault.threshold} required`,
      });
      return;
    }

    // Find shares matching the recovery proofs
    const shares = await MpcShare.findAll({
      where: {
        vaultId: vault.vaultId,
        proofOfValidity: {
          [require('sequelize').Op.in]: recoveryProofs.slice(0, vault.threshold),
        },
      },
      limit: vault.threshold,
    });

    if (shares.length < vault.threshold) {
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
        const decryptedShare = await EncryptionManager.decryptShare(
          share.encryptedShare,
          share.participantDid
        );
        decryptedShares.push(decryptedShare);
        participantList.push(share.participantDid);

        // Validate each share
        const isValid = await SharingService.validateShare(decryptedShare, share.proofOfValidity!);
        if (!isValid) {
          throw new Error(`Share from ${share.participantDid} failed validation`);
        }
      } catch (error) {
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
      restoredCredential = await SharingService.reconstructSecret(decryptedShares);
    } catch (error) {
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

    if (restoredHash !== vault.credentialHash) {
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
    console.error('Restore error:', error);
    res.status(500).json({
      error: 'Failed to restore credential',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
