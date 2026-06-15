export interface VerifiableCredential {
  '@context': string[];
  type: string[];
  issuer: string;
  credentialSubject: Record<string, unknown>;
  issuanceDate: string;
  proof?: Record<string, unknown>;
}

export interface MpcServiceInterface {
  splitSecret(
    credential: VerifiableCredential,
    threshold: number,
    total: number,
    participants: string[]
  ): Promise<SplitSecretResult>;

  validateShare(share: string, proof: string): Promise<boolean>;

  reconstructSecret(shares: string[]): Promise<VerifiableCredential>;
}

export interface SplitSecretResult {
  vaultId: string;
  secretId: string;
  shares: Map<string, string>;
  proofOfValidity: string;
  proofMap?: Map<string, string>; // Unique proof for each share
  credentialHash: string;
}

export interface RecoverySessionState {
  sessionId: string;
  vaultId: string;
  requestedBy: string;
  sharesProvided: number;
  threshold: number;
  status: 'pending' | 'complete' | 'expired' | 'failed';
  startedAt: Date;
  completedAt?: Date;
}

export interface AuditEntry {
  sessionId: string;
  action: string;
  participant: string;
  success: boolean;
  details?: Record<string, unknown>;
  timestamp: Date;
}

export interface StoreRequest {
  secretId: string;
  credentialData: VerifiableCredential;
  threshold?: number;
  participants: string[];
  expiresAt?: string;
}

export interface RetrieveRequest {
  secretId: string;
  participantDid: string;
}

export interface RestoreRequest {
  secretId: string;
  recoveryProofs: string[];
}

export interface RestoreResponse {
  restoredCredential: VerifiableCredential;
  recoveryAudit: {
    timestamp: string;
    participants: string[];
    status: 'success' | 'failed';
  };
}
