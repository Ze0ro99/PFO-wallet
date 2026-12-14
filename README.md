# PFO Wallet

A focused wallet portal for Pi-authenticated owners. It displays verified Pi subscription receipts and read-only internal PFO/PFOs accounting. It does not custody keys, sign transactions, transfer funds or modify past payments.

## Scope
- Pi-authenticated account context
- Private payment and entitlement history (server-authorized only)
- Separate PFO and PFOs point balances
- Receipt provenance and audit export
- Explicit Mainnet/Testnet endpoint selection

## Network isolation
The portal has separate `PI_MAINNET_API_BASE_URL` and `PI_TESTNET_API_BASE_URL` settings. Selecting one network never falls back to the other. No cross-network copying of user, payment, entitlement, wallet or ledger rows is permitted.

## Local development
```bash
npm install
npm test
npm run lint
npm run build
```

Copy `.env.example` to `.env.local` and provide only approved server-side values. No private key or Pi Wallet seed belongs in this repository.

## Safety status
This is the isolated portal foundation. Features requiring user authorization, security review, Pi policy approval or a live provider contract remain disabled until their acceptance tests pass.
