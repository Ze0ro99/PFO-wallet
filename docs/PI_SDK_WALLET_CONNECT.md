# Pi SDK wallet connection

## Purpose

This portal uses the official Pi Browser SDK v2.0 for a user-initiated wallet connection. It requests only the `username` and `wallet_address` scopes. The returned wallet address and username are held in page memory for presentation; the SDK access token and user object are not forwarded to this application's backend.

Public account inspection remains a separate, explicit, user-submitted action through the read-only Pi Horizon endpoint. The endpoint accepts a public G-address only and strictly selects either the Mainnet or Testnet Horizon host. It does not sign or submit transactions.

## Required Pi Developer Portal setup

Pi app registrations are network-bound. Maintain separate app registrations for Pi Testnet and Pi Mainnet. Register each app URL in the Pi Developer Portal using Pi Browser, enable the `wallet_address` scope, and keep each app's Server API Key private. Never reuse a Testnet API key as a Mainnet credential or expose server keys in browser variables.

This repository does not claim that either registration or production access approval has been completed. The SDK connect action must be validated in Pi Browser separately for each registered app URL after the owner configures the URLs and registrations.

## Implementation checks

- [x] Load `https://sdk.minepi.com/pi-sdk.js` before the page calls the SDK.
- [x] Initialize `Pi.init({ version: "2.0" })` once per browser page.
- [x] Request only `username` and `wallet_address`.
- [x] Validate the returned public address format before displaying it.
- [x] Do not persist the wallet address or access token.
- [x] Do not send SDK profile data to this portal's backend.
- [x] Keep Horizon account lookup explicit, read-only, and network-specific.
- [ ] Register and configure separate Mainnet and Testnet Pi apps in Developer Portal.
- [ ] Verify the connect flow in Pi Browser for both registered app URLs.
- [ ] Add authenticated private payment history and PFO/PFOs ledger views only after a separate access-controlled backend and RLS audit.
- [ ] Add transaction signing or transfers only after a separate security review and explicit owner decision; they are intentionally absent here.

## Security scope

No seed phrase, private key, secret key, Server API Key, app wallet seed, or transaction-signing capability is collected by this portal. PFO/PFOs remain internal accounting units unless separately authorized and released under Pi Network requirements.
