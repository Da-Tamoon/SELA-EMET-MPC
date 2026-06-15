# SELA MPC - Quick Start Guide

## Three Core Scripts: Store, Retrieve, Restore (with 2+ Keys)

This implementation provides Shamir's Secret Sharing for encrypted credential recovery.

## API Endpoints

### 1. Store (Split Credential)
**POST** `/api/mpc/store`

Splits a credential into encrypted shares and stores them.

**Request:**
```bash
curl -X POST http://localhost:3013/api/mpc/store \
  -H "Content-Type: application/json" \
  -d '{
    "secretId": "secret-uuid-001",
    "credentialData": {
      "@context": ["https://www.w3.org/2018/credentials/v1"],
      "type": ["VerifiableCredential"],
      "issuer": "did:sela:issuer123",
      "credentialSubject": {
        "id": "did:sela:subject456",
        "name": "John Doe"
      },
      "issuanceDate": "2026-01-15T12:00:00Z"
    },
    "threshold": 2,
    "participants": [
      "did:sela:participant1",
      "did:sela:participant2",
      "did:sela:participant3"
    ]
  }'
```

**Response (201 Created):**
```json
{
  "vaultId": "vault-uuid-123",
  "sessionId": "session-uuid-456",
  "secretId": "secret-uuid-001",
  "threshold": 2,
  "totalShares": 3,
  "proof": "proof-hex-string",
  "message": "Credential successfully split into shares"
}
```

### 2. Retrieve (Get Encrypted Share)
**GET** `/api/mpc/retrieve/:secretId/:participantDid`

Retrieves the encrypted share for a specific participant.

**Request:**
```bash
curl -X GET "http://localhost:3013/api/mpc/retrieve/secret-uuid-001/did:sela:participant1"
```

**Response (200 OK):**
```json
{
  "encryptedShare": "iv:encrypted:authTag",
  "shareIndex": 1,
  "vaultId": "vault-uuid-123",
  "secretId": "secret-uuid-001",
  "threshold": 2,
  "totalShares": 3,
  "expiresAt": null,
  "message": "Share retrieved successfully"
}
```

### 3. Restore (Reconstruct with 2+ Shares)
**POST** `/api/mpc/restore`

Reconstructs the original credential using 2 or more encrypted shares.

**Request:**
```bash
curl -X POST http://localhost:3013/api/mpc/restore \
  -H "Content-Type: application/json" \
  -d '{
    "secretId": "secret-uuid-001",
    "recoveryProofs": [
      "proof-from-share-1",
      "proof-from-share-2"
    ]
  }'
```

**Response (200 OK):**
```json
{
  "restoredCredential": {
    "@context": ["https://www.w3.org/2018/credentials/v1"],
    "type": ["VerifiableCredential"],
    "issuer": "did:sela:issuer123",
    "credentialSubject": {
      "id": "did:sela:subject456",
      "name": "John Doe"
    },
    "issuanceDate": "2026-01-15T12:00:00Z"
  },
  "recoveryAudit": {
    "timestamp": "2026-06-15T12:00:00Z",
    "participants": [
      "did:sela:participant1",
      "did:sela:participant2"
    ],
    "status": "success",
    "sharesUsed": 2
  },
  "message": "Credential successfully restored"
}
```

## Get Audit Log
**GET** `/api/mpc/audit/:secretId`

Retrieve complete audit trail for a secret.

**Response:**
```json
{
  "events": [
    {
      "timestamp": "2026-06-15T11:00:00Z",
      "action": "store",
      "participant": "did:sela:issuer123",
      "success": true,
      "details": {
        "secretId": "secret-uuid-001",
        "threshold": 2,
        "totalShares": 3
      }
    },
    {
      "timestamp": "2026-06-15T11:30:00Z",
      "action": "retrieve",
      "participant": "did:sela:participant1",
      "success": true,
      "details": {
        "secretId": "secret-uuid-001"
      }
    },
    {
      "timestamp": "2026-06-15T12:00:00Z",
      "action": "restore",
      "participant": "unknown",
      "success": true,
      "details": {
        "secretId": "secret-uuid-001",
        "participantCount": 2,
        "participants": ["did:sela:participant1", "did:sela:participant2"]
      }
    }
  ]
}
```

## Installation & Development

### Prerequisites
- Node.js 18+
- npm or yarn

### Setup
```bash
cd sela-mpc
npm install
```

### Development Server
```bash
npm run dev
```
Server will start on port 3013 (or `$PORT` environment variable)

### Build for Production
```bash
npm run build
```
Compiles TypeScript to `dist/` directory

### Testing
```bash
npm test                 # Run once
npm run test:watch     # Watch mode
```

### Linting
```bash
npm run lint            # Check
npm run lint:fix        # Auto-fix
```

## Docker Deployment

### Build Image
```bash
docker build -t sela-mpc .
```

### Run Container
```bash
docker run -p 3013:3013 \
  -e MPC_THRESHOLD=2 \
  -e MPC_TOTAL_PARTICIPANTS=5 \
  -v mpc_data:/app/data \
  sela-mpc
```

### Docker Compose (Full Stack)
```bash
cd ..  # Go to sela-apps root
docker-compose up -d sela-mpc
```

## Configuration

### Environment Variables
```
PORT=3013
NODE_ENV=development|production
MPC_THRESHOLD=2                          # Minimum shares to restore
MPC_TOTAL_PARTICIPANTS=5                 # Default total shares
MPC_RECOVERY_TIMEOUT=3600000            # Session timeout (1 hour)
CORS_ORIGINS=*                           # CORS allowed origins
LOG_LEVEL=info|debug|warn|error
DATABASE_PATH=./data/mpc.sqlite3
DATABASE_LOGGING=false
```

## Key Cryptographic Features

1. **Shamir's Secret Sharing** (3-of-5 example)
   - Credential split into 5 shares
   - Any 3 shares can reconstruct original
   - Single share cannot expose credential

2. **Per-Participant Encryption**
   - Each share encrypted with participant's DID-derived key
   - Prevents share theft/collusion attack
   - Uses AES-256-GCM with authentication

3. **Integrity Verification**
   - Credential hash verified after reconstruction
   - Schnorr proofs validate each share
   - Tampering detection built-in

4. **Audit Trail**
   - All operations logged (store, retrieve, restore)
   - Compliance tracking
   - Failed operations recorded with reasons

## Two Key Recovery Example

Scenario: 2-of-3 threshold for faster recovery

1. **Store Phase** (Issuer)
   ```
   Credential → Shamir Split (2-of-3) → Share1, Share2, Share3
                  ↓
             Each encrypted per participant
   ```

2. **Retrieve Phase** (Participants)
   ```
   Participant1 → requests Share1 → receives encrypted Share1
   Participant2 → requests Share2 → receives encrypted Share2
   ```

3. **Restore Phase** (Recovery Requester)
   ```
   Share1 + Share2 → Decrypt → Reconstruct → Original Credential
   ```

## Security Considerations

- ✅ No single share leaks credential
- ✅ Each participant only sees their encrypted share
- ✅ Requires majority threshold
- ✅ Audit log prevents denial of recovery
- ✅ Hash verification prevents tampering
- ✅ Rate limiting on recovery attempts
- ✅ Session timeouts prevent replay

## Related Documentation

- [SELA Architecture](../docs/05_system-architecture.md)
- [Credential Lifecycle](../docs/06_credential-lifecycle.md)
- [Security Model](../docs/08_security-goals.md)

## Support

For issues or questions about MPC recovery:
- Check audit logs for operation details
- Verify threshold meets requirements
- Ensure all shares are encrypted/decrypted properly
- Check database connectivity

## Future Enhancements

- [ ] Zero-knowledge proofs for share validity
- [ ] Threshold ECDSA for blockchain keys
- [ ] Cross-domain recovery (federation)
- [ ] Blockchain-anchored audit logs
- [ ] Custom threshold per credential type
