import { create } from 'zustand';
import { VerifiableCredential } from '../api/mpcClient';

const ACCOUNTS_STORAGE_KEY = 'sela-mpc-accounts';

const readAccountsFromStorage = (): UserAccount[] => {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as UserAccount[]) : [];
  } catch {
    return [];
  }
};

const writeAccountsToStorage = (accounts: UserAccount[]) => {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage errors in demo mode
  }
};

export interface UserAccount {
  id: string;
  name: string;
  did: string;
  role: 'owner' | 'guardian' | 'issuer' | 'custom';
  publicKey: string;
  privateKey: string;
  createdAt: string;
}

export interface Vault {
  vaultId: string;
  sessionId: string;
  secretId: string;
  threshold: number;
  totalShares: number;
  proof: string;
  participants: string[];
  credentialHash: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface Share {
  secretId: string;
  participantDid: string;
  encryptedShare: string;
  proofOfValidity?: string;
  shareIndex: number;
  vaultId: string;
  threshold: number;
  totalShares: number;
  expiresAt: string | null;
  retrievedAt: string;
}

export interface RecoverySession {
  sessionId: string;
  secretId: string;
  shares: Share[];
  status: 'collecting' | 'ready' | 'restoring' | 'completed' | 'failed';
  restoredCredential: VerifiableCredential | null;
  error: string | null;
  createdAt: string;
}

interface MpcStore {
  vaults: Vault[];
  currentVault: Vault | null;
  recoverySession: RecoverySession | null;
  shares: Share[];
  accounts: UserAccount[];
  activeAccountId: string | null;
  
  addVault: (vault: Vault) => void;
  setCurrentVault: (vault: Vault | null) => void;
  addShare: (share: Share) => void;
  removeShare: (secretId: string, participantDid: string) => void;
  addAccount: (account: UserAccount) => void;
  removeAccount: (accountId: string) => void;
  setActiveAccount: (accountId: string | null) => void;
  replaceAccounts: (accounts: UserAccount[]) => void;
  startRecoverySession: (sessionId: string, secretId: string) => void;
  addShareToSession: (share: Share) => void;
  removeShareFromSession: (participantDid: string) => void;
  setRecoveryStatus: (status: RecoverySession['status']) => void;
  setRecoveredCredential: (credential: VerifiableCredential) => void;
  setRecoveryError: (error: string | null) => void;
  clearSession: () => void;
}

export const useMpcStore = create<MpcStore>((set) => ({
  vaults: [],
  currentVault: null,
  recoverySession: null,
  shares: [],
  accounts: readAccountsFromStorage(),
  activeAccountId: null,

  addVault: (vault: Vault) =>
    set((state) => ({
      vaults: [vault, ...state.vaults],
      currentVault: vault,
    })),

  setCurrentVault: (vault: Vault | null) =>
    set(() => ({
      currentVault: vault,
    })),

  addShare: (share: Share) =>
    set((state) => ({
      shares: [share, ...state.shares],
    })),

  removeShare: (secretId: string, participantDid: string) =>
    set((state) => ({
      shares: state.shares.filter(
        (s) => !(s.secretId === secretId && s.participantDid === participantDid)
      ),
    })),

  addAccount: (account: UserAccount) =>
    set((state) => {
      const accounts = [account, ...state.accounts];
      writeAccountsToStorage(accounts);
      return {
        accounts,
        activeAccountId: state.activeAccountId ?? account.id,
      };
    }),

  removeAccount: (accountId: string) =>
    set((state) => {
      const accounts = state.accounts.filter((a) => a.id !== accountId);
      writeAccountsToStorage(accounts);
      return {
        accounts,
        activeAccountId: state.activeAccountId === accountId ? null : state.activeAccountId,
      };
    }),

  setActiveAccount: (accountId: string | null) =>
    set(() => ({
      activeAccountId: accountId,
    })),

  replaceAccounts: (accounts: UserAccount[]) =>
    set(() => {
      writeAccountsToStorage(accounts);
      return { accounts };
    }),

  startRecoverySession: (sessionId: string, secretId: string) =>
    set(() => ({
      recoverySession: {
        sessionId,
        secretId,
        shares: [],
        status: 'collecting',
        restoredCredential: null,
        error: null,
        createdAt: new Date().toISOString(),
      },
    })),

  addShareToSession: (share: Share) =>
    set((state) => {
      if (!state.recoverySession) return state;
      return {
        recoverySession: {
          ...state.recoverySession,
          shares: [
            ...state.recoverySession.shares.filter(
              (s) => s.participantDid !== share.participantDid
            ),
            share,
          ],
        },
      };
    }),

  removeShareFromSession: (participantDid: string) =>
    set((state) => {
      if (!state.recoverySession) return state;
      return {
        recoverySession: {
          ...state.recoverySession,
          shares: state.recoverySession.shares.filter(
            (s) => s.participantDid !== participantDid
          ),
        },
      };
    }),

  setRecoveryStatus: (status: RecoverySession['status']) =>
    set((state) => {
      if (!state.recoverySession) return state;
      return {
        recoverySession: {
          ...state.recoverySession,
          status,
        },
      };
    }),

  setRecoveredCredential: (credential: VerifiableCredential) =>
    set((state) => {
      if (!state.recoverySession) return state;
      return {
        recoverySession: {
          ...state.recoverySession,
          restoredCredential: credential,
          status: 'completed',
        },
      };
    }),

  setRecoveryError: (error: string | null) =>
    set((state) => {
      if (!state.recoverySession) return state;
      return {
        recoverySession: {
          ...state.recoverySession,
          error,
          status: error ? 'failed' : state.recoverySession.status,
        },
      };
    }),

  clearSession: () =>
    set(() => ({
      recoverySession: null,
    })),
}));
