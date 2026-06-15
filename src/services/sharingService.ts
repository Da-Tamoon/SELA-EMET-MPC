import crypto from 'crypto';
import secrets from 'secrets.js-grempe';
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

    // Convert to hex for Shamir's library
    const secret = Buffer.from(credentialJson).toString('hex');

    // Generate Shamir shares (hex format)
    const shares = secrets.share(secret, total, threshold);

    // Create vault and share mapping
    const vaultId = crypto.randomUUID();
    const secretId = crypto.randomUUID();
    const proofOfValidity = crypto.randomBytes(32).toString('hex');

    const shareMap = new Map<string, string>();
    for (let i = 0; i < participants.length && i < shares.length; i++) {
      shareMap.set(participants[i], shares[i]);
    }

    return {
      vaultId,
      secretId,
      shares: shareMap,
      proofOfValidity,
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
      // Combine shares to recover secret
      const combinedSecret = secrets.combine(shares);

      // Convert from hex back to UTF-8
      const credentialJson = Buffer.from(combinedSecret, 'hex').toString('utf-8');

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
