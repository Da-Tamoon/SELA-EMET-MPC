# SELA MPC Frontend

React + TypeScript single-page application for managing Shamir's Secret Sharing credential recovery.

## Features

- **Store Credential**: Split a VerifiableCredential into t-of-n shares
- **Retrieve Share**: Securely download your encrypted share as a participant
- **Restore Credential**: Reconstruct the original credential from threshold shares
- **Real-time Status**: Track share collection and recovery progress

## Quick Start

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` and proxies to backend at `http://localhost:3013`.

## Architecture

- **UI Framework**: React 18 + TypeScript
- **Build Tool**: Vite
- **State Management**: Zustand
- **HTTP Client**: Axios
- **Styling**: Tailwind CSS
- **API Client**: Strongly-typed `mpcClient` for backend endpoints

## Project Structure

```
src/
  api/
    mpcClient.ts      # Axios HTTP client + type definitions
  stores/
    mpcStore.ts       # Zustand store for vault/session state
  components/
    StoreForm.tsx     # Store credential form
    RetrieveForm.tsx  # Retrieve share form
    RestoreForm.tsx   # Restore credential form
  App.tsx             # Main app with tab navigation
  main.tsx            # React entry point
  index.css           # Tailwind + global styles
```

## Key Files

### `mpcClient.ts`
Axios-based API client with TypeScript interfaces for all endpoints:
- `storeCredential()` - POST /api/mpc/store
- `retrieveShare()` - GET /api/mpc/retrieve/:secretId/:participantDid
- `restoreCredential()` - POST /api/mpc/restore
- `health()` - GET /health

### `mpcStore.ts`
Zustand store managing:
- Vaults (list + current)
- Shares (retrieve + recovery session)
- Recovery sessions (status, shares, restored credential)

## Development

```bash
npm run dev      # Start dev server with hot reload
npm run build    # Production build
npm run preview  # Preview prod build
```

## Environment

Backend API defaults to `http://localhost:3013`. Edit `vite.config.ts` proxy if different.

## UI Design

- **Tab Navigation**: Switch between Store/Retrieve/Restore flows
- **Form Validation**: Required fields, error messages
- **Status Displays**: Success/error alerts, share collection progress
- **JSON Display**: Formatted credential/proof previews

## Error Handling

Maps backend HTTP status codes to user-friendly messages:
- `404` → "Vault not found"
- `410` → "Vault has expired"
- `422` → "Share validation failed"
- `403` → "Participant unauthorized"
