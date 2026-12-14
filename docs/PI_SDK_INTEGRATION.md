# Pi SDK integration contract

## Browser SDK lifecycle
1. Load the official SDK script from `https://sdk.minepi.com/pi-sdk.js` in the root layout.
2. Initialize with `Pi.init({ version: "2.0", sandbox })` exactly once before authentication. The sandbox flag is a deployment setting, not a user-controlled network toggle.
3. Ask for `username` and `wallet_address` scopes only when the Pioneer chooses to connect. The public address is used for display and a public Horizon lookup.
4. Never request a passphrase, secret seed or private key. Do not add a server signing path to this portal.

## Network configuration
- **Pi Mainnet app:** `NEXT_PUBLIC_PORTAL_NETWORK=mainnet`, `NEXT_PUBLIC_PI_SDK_SANDBOX=false`.
- **Direct Pi Testnet app:** `NEXT_PUBLIC_PORTAL_NETWORK=testnet`, `NEXT_PUBLIC_PI_SDK_SANDBOX=false`. Register this as its own Testnet app in the Pi Developer Portal.
- **Pi Sandbox development app:** use the SDK's `sandbox=true` setting only for an app opened in the Pi Sandbox environment. Sandbox is not the same as direct Pi Testnet.
- A Pi app registration is bound to one network. The two public Horizon URLs are independently allow-listed by the backend; the network selector changes the public read-only data source and never changes the Pi app registration.

The independent Vercel projects are configured as follows:
- `pfo-wallet-portal`: Mainnet, SDK sandbox false.
- `pfo-wallet-testnet-portal`: direct Testnet, SDK sandbox false.

## Identity and payment boundaries
The public account inspector does not send the Pi access token to its ledger endpoint and does not use Pi identity to read private records. Any future private wallet history or PFO/PFOs balance endpoint must verify the access token with Pi Platform API `GET /v2/me` on the server, then use the verified app UID in a server-authorized query. Do not trust a UID, wallet address or username supplied by the browser as authorization.

The portal intentionally does not call `Pi.createPayment`, payment approval/completion, A2U or wallet signing. Paid subscriptions and marketplace settlement remain owned by the existing Mainnet payment service and are outside this read-only repository.

## Official references
- https://developers.minepi.com/docs/api-reference/SdkReference
- https://developers.minepi.com/docs/api-reference/PlatformAPI
- https://developers.minepi.com/docs/accept-payment/Payments
