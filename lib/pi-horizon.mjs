const PI_HORIZON_HOSTS = Object.freeze({
  mainnet: "api.mainnet.minepi.com",
  testnet: "api.testnet.minepi.com"
});
export function isPiPublicKey(value) {
  return typeof value === "string" && /^G[A-Z2-7]{55}$/.test(value.trim());
}
export function getPiHorizonBase(network, env = {}) {
  if (network !== "mainnet" && network !== "testnet") return null;
  const expectedHost = PI_HORIZON_HOSTS[network];
  const key = network === "mainnet" ? "PI_MAINNET_HORIZON_URL" : "PI_TESTNET_HORIZON_URL";
  const candidate = String(env[key] ?? ("https://" + expectedHost)).trim();
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" || url.hostname !== expectedHost || url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) return null;
    return url.origin;
  } catch { return null; }
}
function amountOrNull(value) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? String(value) : null;
}
export function normalizeWalletSummary(account, operationsPayload, publicAddress, network) {
  if (!isPiPublicKey(publicAddress)) throw new TypeError("A valid Pi public account address is required.");
  if (network !== "mainnet" && network !== "testnet") throw new TypeError("An explicit Pi network is required.");
  if (!account || typeof account !== "object" || !Array.isArray(account.balances)) throw new TypeError("The selected Horizon account response is incomplete.");
  const nativeBalance = account.balances.find(item => item?.asset_type === "native");
  const balance = amountOrNull(nativeBalance?.balance);
  const records = Array.isArray(operationsPayload?._embedded?.records) ? operationsPayload._embedded.records : [];
  const recentOperations = records.slice(0, 10).map(record => {
    const type = typeof record?.type === "string" ? record.type : "unknown";
    const source = record?.from ?? record?.source_account ?? null;
    const destination = record?.to ?? null;
    const direction = source === publicAddress ? "outgoing" : destination === publicAddress ? "incoming" : "account_related";
    const nativePayment = record?.asset_type === "native" && ["payment", "create_account", "path_payment_strict_receive", "path_payment_strict_send", "manage_buy_offer", "manage_sell_offer"].includes(type);
    return {
      type,
      direction,
      amountPi: nativePayment ? amountOrNull(record.amount) : null,
      createdAt: typeof record?.created_at === "string" ? record.created_at : null,
      successful: typeof record?.transaction_successful === "boolean" ? record.transaction_successful : null
    };
  });
  return {
    status: balance === null ? "partial" : "connected",
    network,
    source: "Pi Horizon public account record",
    addressMasked: publicAddress.slice(0, 6) + "…" + publicAddress.slice(-6),
    nativeBalancePi: balance,
    sequence: typeof account.sequence === "string" && /^[0-9]+$/.test(account.sequence) ? account.sequence : null,
    subentryCount: Number.isSafeInteger(Number(account.subentry_count)) ? Number(account.subentry_count) : null,
    lastModifiedLedger: Number.isSafeInteger(Number(account.last_modified_ledger)) ? Number(account.last_modified_ledger) : null,
    recentOperations,
    fetchedAtUtc: new Date().toISOString(),
    privacy: "The public address is used for this request only. No raw counterparties, transaction hashes, secret keys or wallet credentials are returned. The app does not persist the input in browser storage or its database; hosting-provider request metadata is subject to provider logging policy."
  };
}
