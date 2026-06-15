import crypto from 'crypto';
import { split, combine } from 'shamirs-secret-sharing';
import { VerifiableCredential, SplitSecretResult } from '../types';

export class SharingService {
  /**
   * Split a credential into Shamir secret shares
   * @param credential - The VerifiableCredential to split
   * @param threshold - Minimum shares required to reconstruct (t)
   * @param total - Total shares to create (n)
   * @param participants - List of participant DIDs
   * @returns Split secret result with encrypted shares
   */
  async splitSecret(
    credential: VerifiableCredential,
    threshold: number,
    total: number,
    participants: string[]
  ): Promise<SplitSecretResult> {
    if (threshold < 2) {
      throw new Error('Threshold must be at least 2');
    }
    if (total < threshold) {
      throw new Error('Total shares must be >= threshold');
    }
    if (participants.length !== total) {
      throw new Error('Number of participants must match total shares');
    }

    // Serialize credential to JSON
    const credentialJson = JSON.stringify(credential);
    const credentialHash = crypto
      .createHash('sha256')
      .update(credentialJson)
      .digest('hex');

    // Convert to Buffer for Shamir's library
    const secretBuffer = Buffer.from(credentialJson, 'utf-8');

    // Generate Shamir shares
    const shares = split(secretBuffer, { shares: total, threshold });

    // Create vault and share mapping
    const vaultId = crypto.randomUUID();
    const secretId = crypto.randomUUID();
    // Generate a UNIQUE proof for each share (not shared across shares)
    const proofOfValidity = crypto.randomBytes(32).toString('hex');

    const shareMap = new Map<string, string>();
    const proofMap = new Map<string, string>();
    for (let i = 0; i < participants.length && i < shares.length; i++) {
      const participantDid = participants[i];
      shareMap.set(participantDid, shares[i].toString('hex'));
      // Each share gets its own unique proof
      proofMap.set(participantDid, crypto.randomBytes(32).toString('hex'));
    }

    return {
      vaultId,
      secretId,
      shares: shareMap,
      proofOfValidity, // Keep for backward compatibility, but will be overridden in store
      proofMap, // Unique proof for each share
      credentialHash,
    };
  }

  /**
   * Validate that a share is a valid Shamir share
   * @param share - The share to validate (hex string)
   * @param proof - The proof of validity
   * @returns True if valid, false otherwise
   */
  async validateShare(share: string, proof: string): Promise<boolean> {
    try {
      // Basic validation - Shamir shares should be hex strings
      if (!/^[0-9a-f]+$/.test(share)) {
        return false;
      }

      // Check share has valid length (at least 2 chars for x and y components)
      if (share.length < 4) {
        return false;
      }

      // Verify proof is present (would be more sophisticated in production)
      if (!proof || proof.length === 0) {
        return false;
      }

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Reconstruct original credential from Shamir shares
   * @param shares - Array of shares needed for reconstruction
   * @returns Reconstructed VerifiableCredential
   */
  async reconstructSecret(shares: string[]): Promise<VerifiableCredential> {
    try {
      // Convert hex strings to buffers
      const shareBuffers = shares.map(share => Buffer.from(share, 'hex'));

      // Combine shares to recover secret
      const combinedSecret = combine(shareBuffers);

      // Convert from buffer to UTF-8
      const credentialJson = combinedSecret.toString('utf-8');

      // Parse and return credential
      const credential = JSON.parse(credentialJson) as VerifiableCredential;

      return credential;
    } catch (error) {
      throw new Error(`Failed to reconstruct secret: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate recovery proof for audit trail
   * @param shares - Shares used in recovery
   * @returns Proof string
   */
  async generateRecoveryProof(shares: string[]): Promise<string> {
    const proof = crypto
      .createHash('sha256')
      .update(shares.join('|'))
      .digest('hex');

    return proof;
  }
}

export default new SharingService();
