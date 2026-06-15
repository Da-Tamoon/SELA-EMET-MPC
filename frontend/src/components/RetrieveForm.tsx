import React, { useState } from 'react';
import { mpcClient } from '../api/mpcClient';
import { useMpcStore } from '../stores/mpcStore';

export const RetrieveShareForm: React.FC = () => {
  const { addShare, accounts, activeAccountId } = useMpcStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    secretId: '',
    participantDid: '',
  });
  const [retrievedShare, setRetrievedShare] = useState<any | null>(null);

  React.useEffect(() => {
    if (!formData.participantDid && activeAccountId) {
      const account = accounts.find((a) => a.id === activeAccountId);
      if (account) {
        setFormData((prev) => ({ ...prev, participantDid: account.did }));
      }
    }
  }, [activeAccountId, accounts, formData.participantDid]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await mpcClient.retrieveShare(
        formData.secretId,
        formData.participantDid
      );

      addShare({
        secretId: formData.secretId,
        participantDid: formData.participantDid,
        encryptedShare: response.encryptedShare,
        proofOfValidity: response.proofOfValidity || undefined,
        shareIndex: response.shareIndex,
        vaultId: response.vaultId,
        threshold: response.threshold,
        totalShares: response.totalShares,
        expiresAt: response.expiresAt,
        retrievedAt: new Date().toISOString(),
      });

      setRetrievedShare(response);
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to retrieve share';
      if (err.response?.status === 410) {
        setError('Vault has expired');
      } else if (err.response?.status === 404) {
        setError('Vault not found');
      } else {
        setError(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const downloadShare = () => {
    if (!retrievedShare) return;
    const dataStr = JSON.stringify(retrievedShare, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `share-${formData.participantDid.slice(0, 8)}.json`;
    link.click();
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-2xl font-bold mb-6">Retrieve Share</h2>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 mb-6">
        <div>
          <label className="block text-sm font-medium mb-2">Secret ID</label>
          <input
            type="text"
            value={formData.secretId}
            onChange={(e) => setFormData({ ...formData, secretId: e.target.value })}
            placeholder="UUID from vault"
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {accounts.length > 0 && (
          <div>
            <label className="block text-sm font-medium mb-2">Select account (optional)</label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              onChange={(e) => {
                const account = accounts.find((a) => a.id === e.target.value);
                if (account) {
                  setFormData({ ...formData, participantDid: account.did });
                }
              }}
              defaultValue=""
            >
              <option value="">Manual DID input</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} - {account.did}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium mb-2">Your DID</label>
          <input
            type="text"
            value={formData.participantDid}
            onChange={(e) => setFormData({ ...formData, participantDid: e.target.value })}
            placeholder="did:sela:..."
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium py-2 px-4 rounded-md transition"
        >
          {loading ? 'Retrieving...' : 'Retrieve Share'}
        </button>
      </form>

      {retrievedShare && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <h3 className="font-bold text-green-900 mb-3">✅ Share Retrieved</h3>
          <div className="space-y-2 text-sm mb-4 font-mono bg-white p-2 rounded overflow-auto max-h-48">
            <p>
              <span className="font-bold">Vault ID:</span> {retrievedShare.vaultId}
            </p>
            <p>
              <span className="font-bold">Share Index:</span> {retrievedShare.shareIndex}
            </p>
            <p>
              <span className="font-bold">Threshold:</span> {retrievedShare.threshold}-of-
              {retrievedShare.totalShares}
            </p>
            {retrievedShare.expiresAt && (
              <p>
                <span className="font-bold">Expires:</span> {retrievedShare.expiresAt}
              </p>
            )}
          </div>
          <button
            onClick={downloadShare}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-md transition"
          >
            📥 Download Share
          </button>
        </div>
      )}
    </div>
  );
};
