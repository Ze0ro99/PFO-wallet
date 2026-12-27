# PFO Wallet

A standalone PFO Wallet workspace for Foresight Paths. The portal loads the official Pi JavaScript SDK and supports Pi Browser authentication using the `username` and `wallet_address` scopes. After consent, it can inspect the returned public wallet address against the explicitly selected Pi Horizon network.

## Current capabilities

- Official Pi SDK v2 initialization and Pi Browser account authentication.
- Public Pi account inspection: native Pi balance, account sequence, subentries, last modified ledger and up to ten recent operations.
- Explicit Mainnet/Testnet selection with hostname allow-listing and no cross-network fallback.
- Responsive wallet workspace using the Foresight cyan/violet visual language.
- Separate PFO and PFOs presentation; internal point balances are not fabricated and remain marked as pending the authenticated points-ledger integration.

## Critical security boundaries

This is a read-only account workspace, not a replacement for the Pi Wallet. It never requests a passphrase, private key or seed; never signs or sends transactions; never calls A2U; and never changes subscriptions, entitlements or PFO/PFOs balances. Pi Browser authentication is used for user-consented presentation of the public wallet address. No access token or wallet credential is sent to this portal's account-inspection endpoint.

Private payment history and internal point balances are not shown until a separate server-side identity verification and row-level authorization integration is reviewed. Pi remains the payment/settlement asset; PFO and PFOs remain separate internal accounting units under the project's existing policy.

## Configuration

Copy `.env.example` to `.env.local`.

- Direct Pi Testnet app: `NEXT_PUBLIC_PORTAL_NETWORK=testnet` and `NEXT_PUBLIC_PI_SDK_SANDBOX=false`.
- Mainnet app: `NEXT_PUBLIC_PORTAL_NETWORK=mainnet` and `NEXT_PUBLIC_PI_SDK_SANDBOX=false`.
- Pi Sandbox development app: use `NEXT_PUBLIC_PI_SDK_SANDBOX=true` only for a separately registered app opened in Pi Sandbox. Pi Sandbox is not the same as direct Pi Testnet.

Keep Mainnet and Testnet Horizon origins fixed to the official hostnames shown in `.env.example`. The public Pi SDK script is loaded from `https://sdk.minepi.com/pi-sdk.js`. Authentication requires Pi Browser and an app URL registered in the Pi Developer Portal.

## Local development

```bash
npm install
npm test
npm run lint
npm run build
```

Use separate Mainnet and direct Testnet app registrations/URLs. Do not place any wallet secret or Server API Key in frontend variables.


## Optional Testnet single-session pilot

PFO Wallet can consume a host-issued, one-use Testnet Pi session handoff from the Foresight host. The feature is disabled by default and requires server-only client, session and Ed25519 public-key configuration. It never receives a Pi access token, never signs or submits payments, and checks central revocation on session reads. The standalone Pi SDK connection remains available while the pilot is disabled.
