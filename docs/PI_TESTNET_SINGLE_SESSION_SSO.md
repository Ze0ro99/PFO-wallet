# Pi Testnet Single-Session Handoff — PFO Wallet Client

**Status:** Client-side integration on a review branch. The feature is disabled unless the Testnet deployment explicitly provides the SSO server settings and public UI flag.

## Client boundary

PFO Wallet does not call Pi.authenticate() when the Testnet SSO flag is enabled. It opens the Foresight Testnet host authorization window, verifies message origin, popup source, high-entropy state and Testnet marker, then forwards only the one-use code and state to its own backend.

The browser never receives the Pi access token, host signing private key, portal client secret, or signed SSO assertion.

The wallet backend redeems the code server-to-server, verifies the Ed25519 signature and exact issuer/audience/network/scope/expiry, then sets an opaque HttpOnly; Secure; SameSite=Lax portal cookie. It does not return the assertion to the browser or place it in localStorage/sessionStorage.

Every authenticated session read calls the host introspection endpoint. Logout must be confirmed by the host before the wallet cookie is cleared. If the host is unavailable, session reads fail closed and logout reports that revocation could not be confirmed.

## Testnet project configuration

- NEXT_PUBLIC_PORTAL_NETWORK=testnet
- NEXT_PUBLIC_PI_SDK_SANDBOX=false
- NEXT_PUBLIC_PI_PORTAL_SSO_ENABLED=true (UI switch)
- PI_PORTAL_SSO_ENABLED=true (server release switch)
- PI_PORTAL_SSO_CLIENT_SECRET (sensitive; wallet backend only)
- PI_PORTAL_SSO_VERIFICATION_PUBLIC_KEY_PEM (public Ed25519 key)

The registered origin is exactly https://pfo-wallet-testnet-portal.vercel.app. Mainnet keeps its current direct Pi SDK behaviour and receives no Testnet SSO secrets or feature flag.

## Validation

Automated tests cover issuer signature, key ID, exact audience and issuer, Testnet-only claims, required scopes, wallet address shape, time bounds and tampering. Pi Browser manual acceptance remains a release gate; successful CI alone does not prove popup interoperability in Pi Browser.
