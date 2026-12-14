# SELA-EMET MPC - Multi-Party Computation for Credential Recovery

A microservice implementing Shamir's Secret Sharing for encrypted credential recovery within the SELA identity ecosystem.

## Overview

SELA MPC enables privacy-preserving credential recovery by splitting credentials into encrypted shares distributed among multiple participants. Recovery requires a threshold number of shares (e.g., 3 of 5) to reconstruct the original credential, preventing single-point compromise.

## Features

- **Shamir's Secret Sharing**: Split credentials into t-of-n threshold shares
- **Encrypted Shares**: Each participant receives encrypted share
- **Multi-Party Recovery**: Requires threshold participants to restore credential
- **Audit Logging**: Complete compliance tracking of all recovery operations
- **Rate Limiting**: Protect against brute-force recovery attempts
- **RESTful API**: Simple HTTP interface for store, retrieve, restore operations

## Architecture

```
┌─────────────────────────────────┐
│  Express.js API Server          │
│  (Port 3013)                    │
└──────────┬──────────────────────┘
           │
    ┌──────▼──────────┐
    │  Services Layer │
    │  - Sharing      │
    │  - Encryption   │
    │  - Audit        │
    └──────┬──────────┘
           │
    ┌──────▼──────────┐
    │  SQLite DB      │
    │  - Vaults       │
    │  - Shares       │
    │  - Sessions     │
    │  - Audit Logs   │
    └─────────────────┘
```

## API Endpoints

### Store Credential
```http
POST /api/mpc/store
Content-Type: application/json

{
  "secretId": "uuid",
  "credentialData": { /* VerifiableCredential */ },
  "threshold": 3,
  "participants": ["did:sela:...", "did:sela:...", ...]
}

Response: 201 Created
{
  "vaultId": "uuid",
  "shares": { "did:sela:...": "encrypted_share", ... },
  "proof": "recovery_proof"
}
```

### Retrieve Share
```http
GET /api/mpc/retrieve/:secretId/:participantDid

Response: 200 OK
{
  "encryptedShare": "share_data",
  "shareIndex": 1,
  "vaultId": "uuid",
  "expiresAt": "2026-06-15T12:00:00Z"
}
```

### Restore Credential (2+ shares)
```http
POST /api/mpc/restore
Content-Type: application/json

{
  "secretId": "uuid",
  "recoveryProofs": ["proof_1", "proof_2", "proof_3"]
}

Response: 200 OK
{
  "restoredCredential": { /* VerifiableCredential */ },
  "recoveryAudit": {
    "timestamp": "2026-06-15T12:00:00Z",
    "participants": ["did:sela:...", ...],
    "status": "success"
  }
}
```

### Audit Log
```http
GET /api/mpc/audit/:secretId

Response: 200 OK
{
  "events": [
    {
      "timestamp": "2026-06-15T12:00:00Z",
      "action": "store|retrieve|restore",
      "participant": "did:sela:...",
      "success": true,
      "reason": ""
    }
  ]
}
```

## Development

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation
```bash
cd sela-mpc
npm install
```

### Development Server
```bash
npm run dev
```
Starts ts-node-dev with auto-reload on file changes.

### Build
```bash
npm run build
```
Compiles TypeScript to `dist/` directory.

### Testing
```bash
npm test          # Run tests once
npm run test:watch # Run tests in watch mode
```

### Linting
```bash
npm run lint      # Check code
npm run lint:fix  # Auto-fix issues
```

## Database Schema

### RecoveryVault
Stores metadata about each credential secret
- `vaultId` - Unique identifier
- `credentialHash` - Hash of original credential for verification
- `threshold` - t in t-of-n sharing
- `ownerDid` - Credential owner DID
- `createdAt` - Creation timestamp
- `expiresAt` - Vault expiration (optional)

### MpcShare
Individual Shamir shares distributed to participants
- `vaultId` - Reference to vault
- `participantDid` - Participant identifier
- `encryptedShare` - Encrypted share data
- `shareIndex` - x-coordinate in Shamir scheme
- `proofOfValidity` - Cryptographic proof of share validity

### RecoverySession
Tracks multi-party recovery flow
- `sessionId` - Unique session identifier
- `vaultId` - Reference to vault
- `requestedBy` - DID requesting recovery
- `sharesProvided` - Count of valid shares submitted
- `threshold` - Required threshold
- `status` - pending/complete/expired/failed
- `startedAt` / `completedAt` - Timestamps

### AuditLog
Complete compliance record
- `sessionId` - Associated session
- `action` - store/retrieve/restore/share_accessed
- `participant` - Actor DID
- `success` - Operation result
- `details` - JSON metadata
- `timestamp` - Event timestamp

## Configuration

### Environment Variables
- `PORT` - Server port (default: 3013)
- `NODE_ENV` - Environment (development/production)
- `DATABASE_PATH` - SQLite database file path
- `MPC_THRESHOLD` - Default threshold (default: 3)
- `MPC_TOTAL_PARTICIPANTS` - Default total shares (default: 5)
- `MPC_RECOVERY_TIMEOUT` - Recovery session timeout in ms (default: 3600000)
- `CORS_ORIGINS` - Allowed CORS origins
- `LOG_LEVEL` - Logging level (info/debug/warn/error)

## Deployment

### Docker
```bash
docker build -t sela-mpc .
docker run -p 3013:3013 \
  -e MPC_THRESHOLD=3 \
  -e MPC_TOTAL_PARTICIPANTS=5 \
  -v mpc_data:/app/data \
  sela-mpc
```

### Docker Compose
See parent [docker-compose.yml](../docker-compose.yml) for orchestration.

## Security Considerations

1. **Share Encryption**: Each share is encrypted with participant's Ed25519 public key
2. **Threshold Recovery**: Requires minimum number of shares, preventing single compromise
3. **Audit Trail**: All operations logged for compliance
4. **Rate Limiting**: Brute-force protection on recovery attempts
5. **Share Expiration**: Optional TTL on stored vaults
6. **Proof Validation**: Schnorr proofs verify share validity

## Cryptographic Stack

- **Shamir's Secret Sharing**: `secrets.js-grempe` library
- **Ed25519 Key Management**: `@noble/ed25519`
- **Hashing**: `@noble/hashes`
- **AEAD Encryption**: ChaCha20-Poly1305 (via libsodium pattern)

## Future Enhancements

- [ ] Replace secrets.js with audited custom implementation
- [ ] Add zero-knowledge proofs for share validity
- [ ] Implement threshold ECDSA for blockchain key recovery
- [ ] Add S/MIME support for cross-domain recovery
- [ ] Enhance audit logging with blockchain anchoring

## Contributing

See [../CONTRIBUTION.md](../CONTRIBUTION.md) for guidelines.

## License

Apache-2.0 - See [../LICENSE](../LICENSE)

## Related Documentation

- [SELA Architecture](../docs/05_system-architecture.md)
- [Credential Lifecycle](../docs/06_credential-lifecycle.md)
- [DID Specification](../docs/17_did_spec_v1.md)
