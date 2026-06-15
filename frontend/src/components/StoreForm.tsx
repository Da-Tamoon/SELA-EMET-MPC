import React, { useState } from 'react';
import { mpcClient, StoreRequest, VerifiableCredential } from '../api/mpcClient';
import { useMpcStore } from '../stores/mpcStore';

export const StoreCredentialForm: React.FC = () => {
  const { addVault, accounts } = useMpcStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIssuerId, setSelectedIssuerId] = useState('');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);
  const [formData, setFormData] = useState({
    secretId: '',
    issuer: '',
    credentialSubject: '',
    participants: '',
    threshold: '',
    expiresAt: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const participantList = selectedParticipantIds.length > 0
        ? accounts
            .filter((a) => selectedParticipantIds.includes(a.id))
            .map((a) => a.did)
        : formData.participants
            .split('\n')
            .map((p) => p.trim())
            .filter((p) => p);

      const selectedIssuer = accounts.find((a) => a.id === selectedIssuerId);
      const issuerDid = selectedIssuer?.did || formData.issuer;

      const credential: VerifiableCredential = {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiableCredential'],
        issuer: issuerDid,
        credentialSubject: formData.credentialSubject
          ? JSON.parse(formData.credentialSubject)
          : {},
        issuanceDate: new Date().toISOString(),
      };

      const request: StoreRequest = {
        secretId: formData.secretId,
        credentialData: credential,
        participants: participantList,
        threshold: formData.threshold ? parseInt(formData.threshold) : undefined,
        expiresAt: formData.expiresAt || undefined,
      };

      const response = await mpcClient.storeCredential(request);
      addVault({
        vaultId: response.vaultId,
        sessionId: response.sessionId,
        secretId: formData.secretId,
        threshold: response.threshold,
        totalShares: response.totalShares,
        proof: response.proof,
        participants: participantList,
        credentialHash: '',
        expiresAt: formData.expiresAt || null,
        createdAt: new Date().toISOString(),
      });

      setFormData({
        secretId: '',
        issuer: '',
        credentialSubject: '',
        participants: '',
        threshold: '',
        expiresAt: '',
      });
      setSelectedParticipantIds([]);

      alert(`✅ Credential stored! Vault ID: ${response.vaultId}`);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to store credential');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-2xl font-bold mb-6">Store Credential</h2>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-2">Secret ID</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={formData.secretId}
              onChange={(e) => setFormData({ ...formData, secretId: e.target.value })}
              placeholder="UUID or identifier"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={() => setFormData({ ...formData, secretId: crypto.randomUUID() })}
              className="px-3 py-2 bg-gray-100 border rounded-md"
            >
              Generate
            </button>
          </div>
        </div>

        {accounts.length > 0 && (
          <div>
            <label className="block text-sm font-medium mb-2">Issuer account (optional)</label>
            <select
              value={selectedIssuerId}
              onChange={(e) => setSelectedIssuerId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="">Manual issuer input</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} - {account.did}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium mb-2">Issuer DID</label>
          <input
            type="text"
            value={formData.issuer}
            onChange={(e) => setFormData({ ...formData, issuer: e.target.value })}
            placeholder="did:sela:..."
            required
            disabled={Boolean(selectedIssuerId)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Credential Subject (JSON)</label>
          <textarea
            value={formData.credentialSubject}
            onChange={(e) => setFormData({ ...formData, credentialSubject: e.target.value })}
            placeholder='{"name": "John Doe"}'
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 h-24 font-mono text-sm"
          />
        </div>

        {accounts.length > 0 && (
          <div>
            <label className="block text-sm font-medium mb-2">Participant accounts (optional)</label>
            <div className="max-h-40 overflow-auto border rounded-md p-2 space-y-1">
              {accounts.map((account) => {
                const checked = selectedParticipantIds.includes(account.id);
                return (
                  <label key={account.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedParticipantIds([...selectedParticipantIds, account.id]);
                        } else {
                          setSelectedParticipantIds(
                            selectedParticipantIds.filter((id) => id !== account.id)
                          );
                        }
                      }}
                    />
                    <span>{account.name} - {account.did}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium mb-2">Participant DIDs (manual fallback)</label>
          <textarea
            value={formData.participants}
            onChange={(e) => setFormData({ ...formData, participants: e.target.value })}
            placeholder="did:sela:participant1&#10;did:sela:participant2&#10;did:sela:participant3"
            required={selectedParticipantIds.length === 0}
            disabled={selectedParticipantIds.length > 0}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 h-24 font-mono text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">Threshold (optional)</label>
            <input
              type="number"
              value={formData.threshold}
              onChange={(e) => setFormData({ ...formData, threshold: e.target.value })}
              min="2"
              placeholder="Default: 3"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Expires At (optional)</label>
            <input
              type="datetime-local"
              value={formData.expiresAt}
              onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium py-2 px-4 rounded-md transition"
        >
          {loading ? 'Storing...' : 'Store Credential'}
        </button>
      </form>
    </div>
  );
};
