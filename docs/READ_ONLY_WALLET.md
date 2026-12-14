# PFO Wallet — read-only public account inspector

This isolated portal reads public Mainnet or Testnet Horizon account metadata from a user-entered Pi public account address. Network selection is explicit and bound to a fixed official Horizon hostname. It retrieves the native Pi balance and at most ten recent operations.

The endpoint returns a minimized account view: no transaction hashes, no full counterparty addresses, no secrets, no browser storage, and no shared cache. Address input is not persisted. The portal does not initialize Pi authentication, sign transactions, send payments, transfer funds, change subscriptions or entitlements, settle PFO/PFOs, or call A2U.

Private payment history and authenticated Pioneer identity are not available in this isolated public-account view. They require a separately reviewed Pi SDK/server identity flow and authorization design before connection.
