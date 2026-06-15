import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { RecoveryVault, MpcShare, RecoverySession } from '../models';
import SharingService from '../services/sharingService';
import EncryptionManager from '../services/encryptionManager';
import AuditLogger from '../services/auditLogger';
import config from '../config/environment';
import { StoreRequest, VerifiableCredential } from '../types';

const router = Router();

/**
 * POST /api/mpc/store
 * Store a credential by splitting it into Shamir shares
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { secretId, credentialData, threshold = config.mpcThreshold, participants, expiresAt } = req.body as StoreRequest;

    // Validate input
    if (!secretId || !credentialData || !participants || participants.length === 0) {
      res.status(400).json({ error: 'Missing required fields: secretId, credentialData, participants' });
      return;
    }

    if (participants.length < threshold) {
      res.status(400).json({
        error: `Number of participants (${participants.length}) must be >= threshold (${threshold})`,
      });
      return;
    }

    const sessionId = uuidv4();

    // Split credential into Shamir shares
    const { vaultId, shares, proofOfValidity, proofMap, credentialHash } = await SharingService.splitSecret(
      credentialData,
      threshold,
      participants.length,
      participants
    );

    // Generate master key and encrypt credential for vault storage
    const masterKey = await EncryptionManager.generateMasterKey();
    const encryptedCredential = await EncryptionManager.encryptCredential(
      JSON.stringify(credentialData),
      masterKey
    );

    // Create recovery vault
    const vault = await RecoveryVault.create({
      vaultId,
      secretId,
      credentialHash,
      credentialData: encryptedCredential,
      threshold,
      totalShares: participants.length,
      ownerDid: credentialData.issuer || 'unknown',
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    });

    // Create individual shares
    const shareRecords = [];
    for (let i = 0; i < participants.length; i++) {
      const participantDid = participants[i];
      const share = Array.from(shares.values())[i];

      if (!share) continue;

      // Encrypt share for participant
      const encryptedShare = await EncryptionManager.encryptShare(share, participantDid);

      // Use unique proof for each share if available, otherwise fall back to shared proof
      const uniqueProof = proofMap?.get(participantDid) || proofOfValidity;

      shareRecords.push({
        vaultId,
        participantDid,
        encryptedShare,
        shareIndex: i + 1,
        proofOfValidity: uniqueProof,
      });
    }

    await MpcShare.bulkCreate(shareRecords);

    // Create recovery session
    const session = await RecoverySession.create({
      sessionId,
      vaultId,
      requestedBy: credentialData.issuer || 'system',
      sharesProvided: 0,
      threshold,
      status: 'pending',
      startedAt: new Date(),
    });

    // Log audit
    await AuditLogger.logStore(sessionId, secretId, credentialData.issuer || 'unknown', threshold, participants.length);

    res.status(201).json({
      vaultId,
      sessionId,
      secretId,
      threshold,
      totalShares: participants.length,
      proof: proofOfValidity,
      message: 'Credential successfully split into shares',
    });
  } catch (error) {
    console.error('Store error:', error);
    res.status(500).json({
      error: 'Failed to store credential',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
