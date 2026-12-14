# Pi SDK integration contract

## Browser SDK lifecycle
1. Load the official SDK script from `https://sdk.minepi.com/pi-sdk.js` in the root layout.
2. Initialize with `Pi.init({ version: "2.0", sandbox })` exactly once before authentication. The sandbox flag is a build-time deployment setting, not a user-controlled network toggle.
3. Ask for `username` and `wallet_address` scopes only when the Pioneer chooses to connect. The public address is used for display and a public Horizon lookup.
4. Never request a passphrase, secret seed or private key. Do not add a server signing path to this portal.

## Network configuration
- Pi Sandbox / Testnet deployment: `NEXT_PUBLIC_PORTAL_NETWORK=testnet`, `NEXT_PUBLIC_PI_SDK_SANDBOX=true`.
- Production deployment: `NEXT_PUBLIC_PORTAL_NETWORK=mainnet`, `NEXT_PUBLIC_PI_SDK_SANDBOX=false`.
- The API route keeps its own strict Horizon hostname allow-list. A network selector only chooses between those two official hosts; it never redirects between them.

## Identity and payment boundaries
The public account inspector does not send the Pi access token to its ledger endpoint and does not use Pi identity to read private records. Any future private wallet history or PFO/PFOs balance endpoint must verify the access token with Pi Platform API `GET /v2/me` on the server, then use the verified app UID in a server-authorized query. Do not trust a UID, wallet address or username supplied by the browser as authorization.

The portal intentionally does not call `Pi.createPayment`, payment approval/completion, A2U or wallet signing. Paid subscriptions and marketplace settlement remain owned by the existing Mainnet payment service and are outside this read-only repository.

## Official references
- https://developers.minepi.com/docs/api-reference/SdkReference
- https://developers.minepi.com/docs/api-reference/PlatformAPI
- https://developers.minepi.com/docs/accept-payment/Payments
