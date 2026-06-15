import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { MpcShare, RecoveryVault } from '../models';
import EncryptionManager from '../services/encryptionManager';
import AuditLogger from '../services/auditLogger';
import config from '../config/environment';

const router = Router();

/**
 * GET /api/mpc/retrieve/:secretId/:participantDid
 * Retrieve an encrypted share for a participant
 */
router.get('/:secretId/:participantDid', async (req: Request, res: Response) => {
  try {
    const { secretId, participantDid } = req.params;
    const sessionId = uuidv4();

    if (config.debugRetrieve) {
      console.log(`[DEBUG-RETRIEVE] Session: ${sessionId}`);
      console.log(`[DEBUG-RETRIEVE] Looking for vault with secretId: ${secretId}`);
      console.log(`[DEBUG-RETRIEVE] Requesting participant: ${participantDid}`);
    }

    // Find vault by secretId
    const vault = await RecoveryVault.findOne({
      where: { secretId },
    });

    if (!vault) {
      if (config.debugRetrieve) console.log(`[DEBUG-RETRIEVE] Vault not found for secretId: ${secretId}`);
      res.status(404).json({ error: 'Vault not found' });
      return;
    }

    if (config.debugRetrieve) {
      console.log(`[DEBUG-RETRIEVE] Vault found:`, {
        vaultId: vault.vaultId,
        threshold: vault.threshold,
        totalShares: vault.totalShares,
        expiresAt: vault.expiresAt,
      });
    }

    // Check expiration
    if (vault.expiresAt && new Date() > vault.expiresAt) {
      if (config.debugRetrieve) console.log(`[DEBUG-RETRIEVE] Vault expired at: ${vault.expiresAt}`);
      await AuditLogger.logRetrieve(sessionId, secretId, participantDid, false, 'Vault expired');
      res.status(410).json({ error: 'Vault has expired' });
      return;
    }

    // Find share for this participant
    if (config.debugRetrieve) {
      console.log(`[DEBUG-RETRIEVE] Looking for share in vault: ${vault.vaultId} for participant: ${participantDid}`);
    }

    const shareRecord = await MpcShare.findOne({
      where: {
        vaultId: vault.vaultId,
        participantDid,
      },
    });

    if (!shareRecord) {
      if (config.debugRetrieve) console.log(`[DEBUG-RETRIEVE] No share found for participant: ${participantDid}`);
      await AuditLogger.logRetrieve(sessionId, secretId, participantDid, false, 'Participant not authorized');
      res.status(403).json({ error: 'Participant not authorized for this share' });
      return;
    }

    if (config.debugRetrieve) {
      console.log(`[DEBUG-RETRIEVE] Share found:`, {
        shareIndex: shareRecord.shareIndex,
        proofOfValidity: shareRecord.proofOfValidity?.substring(0, 16) + '...',
        encryptedShareLength: shareRecord.encryptedShare.length,
      });
    }

    // Update access timestamp
    shareRecord.accessedAt = new Date();
    await shareRecord.save();

    // Log access
    await AuditLogger.logShareAccessed(sessionId, secretId, participantDid, shareRecord.shareIndex);
    await AuditLogger.logRetrieve(sessionId, secretId, participantDid, true);

    if (config.debugRetrieve) {
      console.log(`[DEBUG-RETRIEVE] Share successfully returned and marked as accessed`);
    }

    res.status(200).json({
      encryptedShare: shareRecord.encryptedShare,
      proofOfValidity: shareRecord.proofOfValidity,
      shareIndex: shareRecord.shareIndex,
      vaultId: vault.vaultId,
      secretId,
      threshold: vault.threshold,
      totalShares: vault.totalShares,
      expiresAt: vault.expiresAt ? vault.expiresAt.toISOString() : null,
      message: 'Share retrieved successfully',
    });
  } catch (error) {
    console.error('Retrieve error:', error);
    res.status(500).json({
      error: 'Failed to retrieve share',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
