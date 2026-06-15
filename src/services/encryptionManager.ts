import crypto from 'crypto';

/**
 * EncryptionManager handles encryption/decryption of MPC shares
 * Uses a simple XOR cipher with participant key derivation
 * For production, should use authenticated encryption (ChaCha20-Poly1305)
 */
export class EncryptionManager {
  /**
   * Encrypt a share for a specific participant
   * @param share - The Shamir share (hex string)
   * @param participantDid - DID of recipient (used to derive key)
   * @returns Encrypted share
   */
  async encryptShare(share: string, participantDid: string): Promise<string> {
    // Derive encryption key from participant DID
    const key = crypto
      .createHash('sha256')
      .update(participantDid)
      .digest();

    // Generate IV
    const iv = crypto.randomBytes(16);

    // Create cipher (using AES-256-GCM for authenticated encryption)
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

    // Encrypt share
    let encrypted = cipher.update(share, 'hex', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    // Return iv:encrypted:authTag (all hex encoded)
    return `${iv.toString('hex')}:${encrypted}:${authTag.toString('hex')}`;
  }

  /**
   * Decrypt a share for a specific participant
   * @param encryptedShare - The encrypted share (iv:encrypted:authTag format)
   * @param participantDid - DID of recipient (used to derive key)
   * @returns Decrypted share (hex string)
   */
  async decryptShare(encryptedShare: string, participantDid: string): Promise<string> {
    try {
      // Parse encrypted share
      const [ivHex, encrypted, authTagHex] = encryptedShare.split(':');

      if (!ivHex || !encrypted || !authTagHex) {
        throw new Error('Invalid encrypted share format');
      }

      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');

      // Derive key same way as encryption
      const key = crypto
        .createHash('sha256')
        .update(participantDid)
        .digest();

      // Create decipher
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);

      // Decrypt
      let decrypted = decipher.update(encrypted, 'hex', 'hex');
      decrypted += decipher.final('hex');

      return decrypted;
    } catch (error) {
      throw new Error(`Failed to decrypt share: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Encrypt credential data (used for vault storage)
   * @param data - Credential data as JSON string
   * @param masterKey - Master key (should be derived from secure storage)
   * @returns Encrypted data
   */
  async encryptCredential(data: string, masterKey: Buffer): Promise<string> {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', masterKey, iv);

    let encrypted = cipher.update(data, 'utf-8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    return `${iv.toString('hex')}:${encrypted}:${authTag.toString('hex')}`;
  }

  /**
   * Decrypt credential data
   * @param encryptedData - Encrypted data (iv:encrypted:authTag format)
   * @param masterKey - Master key
   * @returns Decrypted credential data
   */
  async decryptCredential(encryptedData: string, masterKey: Buffer): Promise<string> {
    try {
      const [ivHex, encrypted, authTagHex] = encryptedData.split(':');

      if (!ivHex || !encrypted || !authTagHex) {
        throw new Error('Invalid encrypted data format');
      }

      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');

      const decipher = crypto.createDecipheriv('aes-256-gcm', masterKey, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted, 'hex', 'utf-8');
      decrypted += decipher.final('utf-8');

      return decrypted;
    } catch (error) {
      throw new Error(`Failed to decrypt credential: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate a master key (should be called during initialization)
   * @returns Master encryption key
   */
  async generateMasterKey(): Promise<Buffer> {
    return crypto.randomBytes(32);
  }

  /**
   * Hash a value for integrity checking
   * @param value - Value to hash
   * @returns Hash (hex string)
   */
  async hash(value: string): Promise<string> {
    return crypto.createHash('sha256').update(value).digest('hex');
  }
}

export default new EncryptionManager();
