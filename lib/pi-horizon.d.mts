export function isPiPublicKey(value: unknown): value is string;
export function getPiHorizonBase(network: "mainnet" | "testnet" | null, env?: Record<string, string | undefined>): string | null;
export function normalizeWalletSummary(account: any, operationsPayload: any, publicAddress: string, network: "mainnet" | "testnet"): {
  status: "connected" | "partial";
  network: "mainnet" | "testnet";
  source: string;
  addressMasked: string;
  nativeBalancePi: string | null;
  sequence: string | null;
  subentryCount: number | null;
  lastModifiedLedger: number | null;
  recentOperations: Array<{type:string;direction:"incoming"|"outgoing"|"account_related";amountPi:string|null;createdAt:string|null;successful:boolean|null}>;
  fetchedAtUtc: string;
  privacy: string;
};
