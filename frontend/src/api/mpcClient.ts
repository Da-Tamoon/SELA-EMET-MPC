import axios from 'axios';

const API_BASE_URL = 'http://localhost:3013';

export interface VerifiableCredential {
  '@context': string[];
  type: string[];
  issuer: string;
  credentialSubject: Record<string, any>;
  issuanceDate: string;
  proof?: Record<string, any>;
}

export interface StoreRequest {
  secretId: string;
  credentialData: VerifiableCredential;
  threshold?: number;
  participants: string[];
  expiresAt?: string;
}

export interface StoreResponse {
  vaultId: string;
  sessionId: string;
  threshold: number;
  totalShares: number;
  proof: string;
  message: string;
}

export interface RetrieveResponse {
  encryptedShare: string;
  proofOfValidity?: string | null;
  shareIndex: number;
  vaultId: string;
  secretId: string;
  threshold: number;
  totalShares: number;
  expiresAt: string | null;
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
    status: string;
    sharesUsed: number;
    sessionId: string;
  };
  message: string;
}

export interface HealthResponse {
  status: string;
  timestamp: string;
  uptime: number;
}

class MpcClient {
  private client;

  constructor(baseURL: string = API_BASE_URL) {
    this.client = axios.create({
      baseURL,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async health(): Promise<HealthResponse> {
    const { data } = await this.client.get<HealthResponse>('/health');
    return data;
  }

  async storeCredential(request: StoreRequest): Promise<StoreResponse> {
    const { data } = await this.client.post<StoreResponse>('/api/mpc/store', request);
    return data;
  }

  async retrieveShare(secretId: string, participantDid: string): Promise<RetrieveResponse> {
    const { data } = await this.client.get<RetrieveResponse>(
      `/api/mpc/retrieve/${secretId}/${participantDid}`
    );
    return data;
  }

  async restoreCredential(request: RestoreRequest): Promise<RestoreResponse> {
    const { data } = await this.client.post<RestoreResponse>('/api/mpc/restore', request);
    return data;
  }
}

export const mpcClient = new MpcClient();
