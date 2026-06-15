import React, { useState } from 'react';
import { mpcClient } from '../api/mpcClient';
import { useMpcStore } from '../stores/mpcStore';

export const RestoreCredentialForm: React.FC = () => {
  const { recoverySession, shares, accounts, addShareToSession, removeShareFromSession, setRecoveryStatus, setRecoveredCredential, setRecoveryError, startRecoverySession, clearSession } = useMpcStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secretId, setSecretId] = useState('');
  const [newProof, setNewProof] = useState('');
  const [selectedShareKey, setSelectedShareKey] = useState('');
  const [restoredData, setRestoredData] = useState<any | null>(null);

  const handleStartSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!secretId.trim()) {
      setError('Secret ID is required');
      return;
    }
    startRecoverySession(`session-${Date.now()}`, secretId);
    setError(null);
  };

  const handleAddShare = () => {
    if (!newProof.trim()) {
      setError('Proof cannot be empty');
      return;
    }
    if (!recoverySession) return;

    addShareToSession({
      secretId: recoverySession.secretId,
      participantDid: `participant-${recoverySession.shares.length + 1}`,
      encryptedShare: newProof,
      proofOfValidity: newProof,
      shareIndex: recoverySession.shares.length + 1,
      vaultId: 'unknown',
      threshold: recoverySession.shares.length + 1,
      totalShares: 5,
      expiresAt: null,
      retrievedAt: new Date().toISOString(),
    });

    setNewProof('');
  };

  const handleRemoveShare = (participantDid: string) => {
    removeShareFromSession(participantDid);
  };

  const handleRestore = async () => {
    if (!recoverySession || recoverySession.shares.length === 0) {
      setError('Add at least one share to restore');
      return;
    }

    setError(null);
    setLoading(true);
    setRecoveryStatus('restoring');

    try {
      const recoveryProofs = recoverySession.shares.map((s) => s.proofOfValidity || s.encryptedShare);
      const response = await mpcClient.restoreCredential({
        secretId: recoverySession.secretId,
        recoveryProofs,
      });

      setRecoveredCredential(response.restoredCredential);
      setRestoredData(response);
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to restore credential';
      setRecoveryError(errorMsg);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  if (!recoverySession) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-bold mb-6">Restore Credential</h2>

        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleStartSession} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Secret ID</label>
            <input
              type="text"
              value={secretId}
              onChange={(e) => setSecretId(e.target.value)}
              placeholder="UUID from vault"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition"
          >
            Start Recovery Session
          </button>
        </form>
      </div>
    );
  }

  if (restoredData) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-bold mb-6">✅ Credential Restored</h2>

        <div className="space-y-4">
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <h3 className="font-bold text-green-900 mb-2">Recovery Successful</h3>
            <div className="text-sm space-y-1 text-green-800">
              <p>
                <span className="font-bold">Session ID:</span> {restoredData.recoveryAudit.sessionId}
              </p>
              <p>
                <span className="font-bold">Shares Used:</span> {restoredData.recoveryAudit.sharesUsed}
              </p>
              <p>
                <span className="font-bold">Timestamp:</span> {restoredData.recoveryAudit.timestamp}
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-bold mb-2">Restored Credential</h3>
            <pre className="bg-gray-100 p-4 rounded-lg overflow-auto max-h-64 text-xs font-mono">
              {JSON.stringify(restoredData.restoredCredential, null, 2)}
            </pre>
          </div>

          <button
            onClick={clearSession}
            className="w-full bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-md transition"
          >
            Start New Recovery
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-2xl font-bold mb-6">Restore Credential</h2>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded text-red-800">
          {error}
        </div>
      )}

      <div className="space-y-6">
        <div>
          <h3 className="font-bold mb-4">
            Collected Shares ({recoverySession.shares.length})
          </h3>

          {recoverySession.shares.length > 0 ? (
            <div className="space-y-2 mb-4">
              {recoverySession.shares.map((share, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between bg-gray-50 p-3 rounded border border-gray-200"
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium">{share.participantDid}</p>
                    <p className="text-xs text-gray-600">Index: {share.shareIndex}</p>
                  </div>
                  <button
                    onClick={() => handleRemoveShare(share.participantDid)}
                    className="text-red-600 hover:text-red-800 font-medium text-sm"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-600 text-sm mb-4">No shares added yet</p>
          )}
        </div>

        {recoverySession && (
          <div>
            <label className="block text-sm font-medium mb-2">Add from retrieved shares</label>
            <select
              value={selectedShareKey}
              onChange={(e) => setSelectedShareKey(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="">Select retrieved share</option>
              {shares
                .filter((s) => s.secretId === recoverySession.secretId)
                .map((s) => {
                  const account = accounts.find((a) => a.did === s.participantDid);
                  const label = account ? `${account.name} (${s.participantDid})` : s.participantDid;
                  const key = `${s.secretId}:${s.participantDid}:${s.retrievedAt}`;
                  return (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  );
                })}
            </select>
            <button
              type="button"
              onClick={() => {
                const found = shares.find(
                  (s) => `${s.secretId}:${s.participantDid}:${s.retrievedAt}` === selectedShareKey
                );
                if (!found) return;
                addShareToSession(found);
                setSelectedShareKey('');
              }}
              className="mt-2 w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 px-4 rounded-md transition"
            >
              Add selected share
            </button>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium mb-2">Add Share Manually (paste proof hex)</label>
          <textarea
            value={newProof}
            onChange={(e) => setNewProof(e.target.value)}
            placeholder="Paste encrypted share or proof hex..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 h-20 font-mono text-sm"
          />
          <button
            onClick={handleAddShare}
            className="mt-2 w-full bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-md transition"
          >
            Add Share
          </button>
        </div>

        <button
          onClick={handleRestore}
          disabled={loading || recoverySession.shares.length === 0}
          className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white font-medium py-2 px-4 rounded-md transition"
        >
          {loading ? 'Restoring...' : 'Restore Credential'}
        </button>

        <button
          onClick={clearSession}
          className="w-full bg-gray-400 hover:bg-gray-500 text-white font-medium py-2 px-4 rounded-md transition"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};
