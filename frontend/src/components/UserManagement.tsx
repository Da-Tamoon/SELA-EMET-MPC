import React, { useMemo, useState } from 'react';
import { UserAccount, useMpcStore } from '../stores/mpcStore';

const randomHex = (bytes: number): string => {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

const createAccount = (name: string, did: string, role: UserAccount['role']): UserAccount => ({
  id: crypto.randomUUID(),
  name,
  did,
  role,
  publicKey: randomHex(32),
  privateKey: randomHex(32),
  createdAt: new Date().toISOString(),
});

export const UserManagement: React.FC = () => {
  const { accounts, addAccount, removeAccount, setActiveAccount, activeAccountId } = useMpcStore();
  const [name, setName] = useState('');
  const [did, setDid] = useState('');
  const [role, setRole] = useState<UserAccount['role']>('guardian');
  const [batchCount, setBatchCount] = useState(5);
  const [prefix, setPrefix] = useState('did:sela:guardian-');

  const sorted = useMemo(
    () => [...accounts].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [accounts]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !did.trim()) {
      return;
    }
    addAccount(createAccount(name.trim(), did.trim(), role));
    setName('');
    setDid('');
  };

  const handleGenerateBatch = () => {
    for (let i = 1; i <= batchCount; i += 1) {
      const account = createAccount(`Guardian ${i}`, `${prefix}${i}`, 'guardian');
      addAccount(account);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6 space-y-6">
      <h2 className="text-2xl font-bold">User Management (DIDs)</h2>

      <div className="grid md:grid-cols-2 gap-4">
        <form onSubmit={handleAdd} className="space-y-3 border rounded p-4">
          <h3 className="font-semibold">Add account</h3>
          <input
            className="w-full px-3 py-2 border rounded"
            placeholder="Display name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            className="w-full px-3 py-2 border rounded"
            placeholder="did:sela:user-1"
            value={did}
            onChange={(e) => setDid(e.target.value)}
          />
          <select
            className="w-full px-3 py-2 border rounded"
            value={role}
            onChange={(e) => setRole(e.target.value as UserAccount['role'])}
          >
            <option value="guardian">guardian</option>
            <option value="owner">owner</option>
            <option value="issuer">issuer</option>
            <option value="custom">custom</option>
          </select>
          <button className="w-full bg-blue-600 text-white py-2 rounded">Add account</button>
        </form>

        <div className="space-y-3 border rounded p-4">
          <h3 className="font-semibold">Generate batch accounts</h3>
          <input
            className="w-full px-3 py-2 border rounded"
            placeholder="DID prefix"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
          />
          <input
            className="w-full px-3 py-2 border rounded"
            type="number"
            min={1}
            max={100}
            value={batchCount}
            onChange={(e) => setBatchCount(Number(e.target.value) || 1)}
          />
          <button onClick={handleGenerateBatch} className="w-full bg-emerald-600 text-white py-2 rounded">
            Generate {batchCount} accounts
          </button>
          <p className="text-xs text-gray-500">Keys are demo-only and stored locally in browser storage.</p>
        </div>
      </div>

      <div>
        <h3 className="font-semibold mb-2">Accounts ({sorted.length})</h3>
        <div className="space-y-2 max-h-96 overflow-auto">
          {sorted.map((acc) => (
            <div key={acc.id} className="border rounded p-3 bg-gray-50">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{acc.name} <span className="text-xs text-gray-500">({acc.role})</span></p>
                  <p className="text-sm font-mono break-all">{acc.did}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveAccount(acc.id)}
                    className={`px-3 py-1 rounded text-sm ${activeAccountId === acc.id ? 'bg-blue-700 text-white' : 'bg-blue-100 text-blue-800'}`}
                  >
                    {activeAccountId === acc.id ? 'Active' : 'Set active'}
                  </button>
                  <button onClick={() => removeAccount(acc.id)} className="px-3 py-1 rounded text-sm bg-red-100 text-red-700">
                    Delete
                  </button>
                </div>
              </div>
              <details className="mt-2">
                <summary className="text-xs cursor-pointer text-gray-600">Show keys</summary>
                <p className="text-xs font-mono mt-1 break-all">pub: {acc.publicKey}</p>
                <p className="text-xs font-mono mt-1 break-all">priv: {acc.privateKey}</p>
              </details>
            </div>
          ))}
          {sorted.length === 0 && <p className="text-gray-500 text-sm">No accounts yet. Add or generate.</p>}
        </div>
      </div>
    </div>
  );
};
