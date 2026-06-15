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

    // Find vault by secretId
    const vault = await RecoveryVault.findOne({
      where: { secretId },
    });

    if (!vault) {
      res.status(404).json({ error: 'Vault not found' });
      return;
    }

    // Check expiration
    if (vault.expiresAt && new Date() > vault.expiresAt) {
      await AuditLogger.logRetrieve(sessionId, secretId, participantDid, false, 'Vault expired');
      res.status(410).json({ error: 'Vault has expired' });
      return;
    }

    // Find share for this participant
    const shareRecord = await MpcShare.findOne({
      where: {
        vaultId: vault.vaultId,
        participantDid,
      },
    });

    if (!shareRecord) {
      await AuditLogger.logRetrieve(sessionId, secretId, participantDid, false, 'Participant not authorized');
      res.status(403).json({ error: 'Participant not authorized for this share' });
      return;
    }

    // Update access timestamp
    shareRecord.accessedAt = new Date();
    await shareRecord.save();

    // Log access
    await AuditLogger.logShareAccessed(sessionId, secretId, participantDid, shareRecord.shareIndex);
    await AuditLogger.logRetrieve(sessionId, secretId, participantDid, true);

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
