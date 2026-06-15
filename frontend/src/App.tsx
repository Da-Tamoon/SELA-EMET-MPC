import React, { useState } from 'react';
import { StoreCredentialForm } from './components/StoreForm';
import { RetrieveShareForm } from './components/RetrieveForm';
import { RestoreCredentialForm } from './components/RestoreForm';
import { UserManagement } from './components/UserManagement';
import './index.css';

type Tab = 'store' | 'retrieve' | 'restore' | 'users';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('store');

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
      <header className="bg-white shadow">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold text-gray-900">🔐 SELA MPC</h1>
          <p className="text-gray-600 text-sm mt-1">
            Multi-Party Computation Credential Recovery
          </p>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {([
            {
              id: 'store',
              label: '📦 Store',
              description: 'Split credential into shares',
            },
            {
              id: 'retrieve',
              label: '📥 Retrieve',
              description: 'Get your encrypted share',
            },
            {
              id: 'restore',
              label: '🔓 Restore',
              description: 'Recover credential from shares',
            },
            {
              id: 'users',
              label: '👥 Users',
              description: 'Manage DID accounts',
            },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`p-4 rounded-lg border-2 transition text-left ${
                activeTab === tab.id
                  ? 'border-blue-600 bg-blue-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <div className="text-lg font-bold">{tab.label}</div>
              <div className="text-sm text-gray-600">{tab.description}</div>
            </button>
          ))}
        </div>

        {activeTab === 'store' && <StoreCredentialForm />}
        {activeTab === 'retrieve' && <RetrieveShareForm />}
        {activeTab === 'restore' && <RestoreCredentialForm />}
        {activeTab === 'users' && <UserManagement />}
      </main>

      <footer className="bg-gray-100 mt-12 py-6 border-t">
        <div className="max-w-6xl mx-auto px-4 text-center text-sm text-gray-600">
          <p>
            Secure credential recovery using Shamir's Secret Sharing (t-of-n threshold
            scheme)
          </p>
          <p className="mt-2">
            Backend: <code className="bg-white px-2 py-1 rounded">localhost:3013</code>
          </p>
        </div>
      </footer>
    </div>
  );
};

export default App;
