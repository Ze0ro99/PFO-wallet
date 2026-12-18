# PFO Wallet — Pi SDK account view and public ledger inspector

The portal loads the official Pi Browser JavaScript SDK from `https://sdk.minepi.com/pi-sdk.js`, initializes SDK version `2.0`, and requests the user's consent for the `username` and `wallet_address` scopes. The wallet address is used for presentation and a public Pi Horizon lookup. A user may also enter a public address manually.

## Network isolation

The app has two explicit public ledger choices:

- Mainnet: `https://api.mainnet.minepi.com`
- Testnet: `https://api.testnet.minepi.com`

The server accepts only the exact HTTPS origins allow-listed in `lib/pi-horizon.mjs`. Unknown networks, alternate hosts and cross-network fallback are rejected. The Pi SDK Sandbox setting is configured separately at build time. A Sandbox app should use `NEXT_PUBLIC_PORTAL_NETWORK=testnet` and `NEXT_PUBLIC_PI_SDK_SANDBOX=true`; the production app should use `mainnet` and `false`.

## Data and privacy boundary

The public-account response is minimized: native balance, sequence, subentry count, last modified ledger and at most ten recent operations. It omits transaction hashes and full counterparty addresses. Address input is not persisted in browser storage or the database. Public ledger information is visible by design; hosting-provider request metadata remains subject to the provider's logging policy.

The Pi access token is not sent to the account-inspection endpoint and is not persisted by this portal. If a future feature uses Pi identity for private data, the backend must verify the access token with the Pi Platform API `GET /v2/me` and authorize each database query server-side. Client-provided UID, username or wallet address must not be treated as proof of identity.

## Explicitly disabled capabilities

This portal does not store or custody keys, sign or submit blockchain transactions, initiate U2A or A2U payments, access private payment history, modify subscriptions or entitlements, or settle PFO/PFOs. Internal PFO and PFOs balances stay hidden until an authenticated server-side points-ledger integration with appropriate row-level security is reviewed and tested.

The connected Pi Wallet remains the user's signing interface. This portal only reads public account data.

## Official references

- [Pi Client SDK reference](https://developers.minepi.com/docs/api-reference/SdkReference)
- [Pi Platform API authentication and payment flow](https://developers.minepi.com/docs/api-reference/PlatformAPI)
- [Pi payment guide](https://developers.minepi.com/docs/accept-payment/Payments)


## In-session privacy display

The Pi balance, account sequence, subentry count, last modified ledger and recent native-operation amounts are hidden by default after a public account lookup. The user can reveal or hide them for the current page session. This is presentation privacy only: it does not change public-ledger visibility or create an authentication boundary. The preference is held in React state and is not persisted to localStorage, sessionStorage or a database.

The viewport permits browser zoom for accessibility. No transaction signing or payment capability is introduced.
