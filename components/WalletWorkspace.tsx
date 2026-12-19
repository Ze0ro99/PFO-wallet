"use client";

import { useEffect, useRef, useState } from "react";
import { formatPrivateValue } from "@/lib/privacy.mjs";
import {
  Activity,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Wallet
} from "lucide-react";

type Network = "mainnet" | "testnet";
type Summary = {
  status: "connected" | "partial";
  network: Network;
  source: string;
  addressMasked: string;
  nativeBalancePi: string | null;
  sequence: string | null;
  subentryCount: number | null;
  lastModifiedLedger: number | null;
  recentOperations: Array<{
    type: string;
    direction: "incoming" | "outgoing" | "account_related";
    amountPi: string | null;
    createdAt: string | null;
    successful: boolean | null;
  }>;
  privacy: string;
};
type Result = Summary | { status: string; error: string; network?: string };
type PiSdk = {
  init: (options: { version: "2.0"; sandbox?: boolean }) => void;
  authenticate: (
    scopes: Array<"username" | "wallet_address">,
    onIncompletePaymentFound: (payment: unknown) => void
  ) => Promise<{
    user: { uid: string; username?: string; wallet_address?: string };
  }>;
};
declare global {
  interface Window {
    Pi?: PiSdk;
  }
}

const configuredNetwork: Network =
  process.env.NEXT_PUBLIC_PORTAL_NETWORK === "testnet" ? "testnet" : "mainnet";
const sdkSandbox = process.env.NEXT_PUBLIC_PI_SDK_SANDBOX === "true";
const testnetSsoEnabled =
  configuredNetwork === "testnet" &&
  process.env.NEXT_PUBLIC_PI_PORTAL_SSO_ENABLED === "true";
const SSO_HOST_ORIGIN = "https://foresight-paths-observatory.vercel.app";
const SSO_AUTHORIZE_URL =
  SSO_HOST_ORIGIN + "/portals/sso/authorize?client_id=pfo-wallet-testnet&state=";

function createPortalSsoState() {
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  let binary = "";
  for (const value of bytes) binary += String.fromCharCode(value);
  return window.btoa(binary).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
}

function isPiPublicKey(value: unknown): value is string {
  return typeof value === "string" && /^G[A-Z2-7]{55}$/.test(value.trim());
}

function networkName(network: Network) {
  return network === "mainnet" ? "Pi Mainnet" : "Pi Testnet";
}

export default function WalletWorkspace() {
  const [network, setNetwork] = useState<Network>(configuredNetwork);
  const [address, setAddress] = useState("");
  const [identity, setIdentity] = useState<{ username: string; address: string } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sdkReady, setSdkReady] = useState(false);
  const [privacyHidden, setPrivacyHidden] = useState(true);
  const sdkInitialized = useRef(false);

  function initializePiSdk() {
    if (!window.Pi) {
      throw new Error("Pi SDK is not available. Open this portal in Pi Browser and try again.");
    }
    if (!sdkInitialized.current) {
      window.Pi.init({ version: "2.0", sandbox: sdkSandbox });
      sdkInitialized.current = true;
    }
    setSdkReady(true);
    return window.Pi;
  }

  useEffect(() => {
    try {
      initializePiSdk();
    } catch {
      setSdkReady(false);
    }
    // The SDK script is loaded by the root layout before the page becomes interactive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!testnetSsoEnabled) return;
    let active = true;
    fetch("/api/auth/sso/session", { credentials: "same-origin", cache: "no-store" })
      .then(async response => response.ok ? response.json() : null)
      .then(async data => {
        if (!active || !data?.authenticated || data.network !== "testnet"
          || typeof data.user?.username !== "string"
          || !isPiPublicKey(data.user?.walletAddress)) return;
        setIdentity({ username: data.user.username, address: data.user.walletAddress });
        setAddress(data.user.walletAddress);
        await readPublicAccount("testnet", data.user.walletAddress);
      })
      .catch(() => {});
    return () => { active = false; };
    // readPublicAccount is intentionally kept out of the dependency list; this
    // bootstrap runs once for the already-established HttpOnly portal session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function readPublicAccount(selectedNetwork: Network, publicAddress: string) {
    setLoading(true);
    setError("");
    setNotice("");
    setResult(null);
    try {
      const response = await fetch("/api/wallet/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ network: selectedNetwork, address: publicAddress.trim() }),
        cache: "no-store",
        signal: AbortSignal.timeout(9000)
      });
      const payload = (await response.json()) as Result;
      if (!response.ok) {
        throw new Error("error" in payload ? payload.error : "The selected Pi Horizon request failed.");
      }
      setResult(payload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Wallet lookup unavailable.");
    } finally {
      setLoading(false);
    }
  }

  async function connectWithForesightTestnetSession() {
    const state = createPortalSsoState();
    const popup = window.open(
      SSO_AUTHORIZE_URL + encodeURIComponent(state),
      "foresight-pi-testnet-sso",
      "popup=yes,width=520,height=680,resizable=yes,scrollbars=yes"
    );
    if (!popup) {
      throw new Error("Allow the Pi sign-in popup, then select Continue with Foresight again.");
    }

    setNotice("Continue in the Foresight Pi sign-in window. Your Pi access token stays on the host.");
    const messagePromise = new Promise<{ code: string; state: string }>((resolve, reject) => {
      const finish = () => {
        window.removeEventListener("message", onMessage);
        window.clearTimeout(timeout);
      };
      const onMessage = (event: MessageEvent) => {
        if (event.origin !== SSO_HOST_ORIGIN || event.source !== popup) return;
        const data = event.data as { type?: string; code?: string; state?: string; network?: string } | null;
        if (data?.type !== "PI_PORTAL_SSO_CODE" || data.state !== state || data.network !== "testnet"
          || typeof data.code !== "string" || !/^[A-Za-z0-9_-]{40,64}$/.test(data.code)) return;
        finish();
        resolve({ code: data.code, state: data.state });
      };
      const timeout = window.setTimeout(() => {
        finish();
        if (!popup.closed) popup.close();
        reject(new Error("Foresight Pi sign-in timed out. Close the window and retry."));
      }, 90_000);
      window.addEventListener("message", onMessage);
    });

    try {
      popup.focus();
      const handoff = await messagePromise;
      if (!popup.closed) popup.close();
      const response = await fetch("/api/auth/sso/redeem", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(handoff),
        cache: "no-store",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.authenticated || !isPiPublicKey(payload?.user?.walletAddress)) {
        throw new Error(payload?.error || "The Foresight Testnet session could not be established.");
      }
      const user = {
        username: typeof payload.user.username === "string" ? payload.user.username : "Pioneer",
        address: payload.user.walletAddress,
      };
      setIdentity(user);
      setAddress(user.address);
      setNotice("Connected through your existing Foresight Pi Testnet session. The wallet remains read-only.");
      await readPublicAccount("testnet", user.address);
    } catch (error) {
      if (!popup.closed) popup.close();
      throw error;
    }
  }

  async function connectPiAccount() {
    setConnecting(true);
    setError("");
    setNotice("");
    try {
      if (network !== configuredNetwork) {
        throw new Error(
          "Pi SDK authentication is configured for " +
            networkName(configuredNetwork) +
            ". Select that network to connect, or enter a public address for the other network."
        );
      }
      if (testnetSsoEnabled && network === "testnet") {
        await connectWithForesightTestnetSession();
        return;
      }
      const pi = initializePiSdk();
      const auth = await pi.authenticate(["username", "wallet_address"], () => {
        setNotice("This read-only wallet does not start or complete payments. Resolve any pending Pi payment in the main Foresight Paths app.");
      });
      const publicAddress = auth.user?.wallet_address;
      if (!isPiPublicKey(publicAddress)) {
        throw new Error("Pi did not return a public wallet address. Check the wallet_address permission in Pi Browser and try again.");
      }
      setIdentity({
        username: auth.user.username || "Pioneer",
        address: publicAddress
      });
      setAddress(publicAddress);
      await readPublicAccount(network, publicAddress);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pi account connection failed.");
    } finally {
      setConnecting(false);
    }
  }

  async function disconnectAccount() {
    if (testnetSsoEnabled && network === "testnet") {
      try {
        const response = await fetch("/api/auth/sso/session", {
          method: "DELETE",
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error("The central Foresight session could not be revoked. Retry disconnect when the host is available.");
        }
      } catch (error) {
        setError(error instanceof Error ? error.message : "The central session could not be revoked.");
        return;
      }
    }
    setIdentity(null);
    setAddress("");
    setResult(null);
    setNotice("Pi account disconnected from this page.");
  }

  function handleNetworkChange(nextNetwork: Network) {
    setNetwork(nextNetwork);
    setResult(null);
    setError("");
    setNotice("");
    if (identity) {
      setIdentity(null);
      setAddress("");
      setNotice("The selected network changed. Connect again on the app's configured network, or enter a public address for this network.");
    }
  }

  const summary = result && "nativeBalancePi" in result ? result : null;
  const formatDate = (value: string | null) => {
    if (!value) return "Time unavailable";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "Time unavailable";
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC"
    }).format(parsed) + " UTC";
  };

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Foresight Paths PFO Wallet home">
          <span className="brand-mark"><Wallet size={22} /></span>
          <span><strong>FORESIGHT PATHS</strong><small>WALLET WORKSPACE</small></span>
        </a>
        <div className="topbar-status">
          <span className="live-dot" />
          <span>{sdkReady ? "Pi SDK ready" : "Pi Browser connection required"}</span>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><ShieldCheck size={14} /> NON-CUSTODIAL · READ ONLY</span>
          <h1>Your Pi account.<br /><span>One clear view.</span></h1>
          <p>Connect through the official Pi Browser SDK to inspect your public Pi account on the selected network. Your keys and wallet credentials never enter this app.</p>
          <div className="hero-actions">
            <button className="button-primary" onClick={connectPiAccount} disabled={connecting || loading || network !== configuredNetwork}>
              <Wallet size={17} /> {connecting ? "Connecting to Pi…" : testnetSsoEnabled && network === "testnet" ? "Continue with Foresight Pi session" : "Connect Pi account"}
            </button>
            <span className="sdk-note">{sdkSandbox ? "Pi SDK sandbox mode" : "Pi SDK production mode"}</span>
          </div>
          {network !== configuredNetwork && (
            <p className="environment-note">SDK sign-in is configured for {networkName(configuredNetwork)}. Public-address inspection remains available on {networkName(network)}.</p>
          )}
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="wallet-orb"><Wallet size={45} strokeWidth={1.2} /></div>
          <span className="orbit-tag tag-one">PI NETWORK</span>
          <span className="orbit-tag tag-two">PFO · PFOs</span>
        </div>
      </section>

      <section className="security-strip" aria-label="Wallet security boundaries">
        <div><LockKeyhole size={17} /><span><strong>No private keys</strong><small>Never requested or stored</small></span></div>
        <div><ShieldCheck size={17} /><span><strong>No signing</strong><small>No outgoing transactions</small></span></div>
        <div><Activity size={17} /><span><strong>Public ledger</strong><small>Direct network read only</small></span></div>
      </section>

      <section className="workspace-panel">
        <div className="section-heading">
          <div><span className="eyebrow">ACCOUNT OBSERVER</span><h2>Wallet overview</h2></div>
          <div className="network-switch" role="group" aria-label="Select Pi network">
            <button className={network === "mainnet" ? "selected" : ""} onClick={() => handleNetworkChange("mainnet")}>Mainnet</button>
            <button className={network === "testnet" ? "selected" : ""} onClick={() => handleNetworkChange("testnet")}>Testnet</button>
          </div>
        </div>

        {identity && (
          <div className="connected-identity">
            <span className="identity-icon"><CircleCheck size={17} /></span>
            <div><strong>{identity.username}</strong><small>Connected in Pi Browser · public address permission</small></div>
            <button className="text-button" onClick={() => { void disconnectAccount(); }}>Disconnect</button>
          </div>
        )}

        <form className="address-form" onSubmit={(event) => { event.preventDefault(); void readPublicAccount(network, address); }}>
          <label htmlFor="public-address">Public Pi wallet address</label>
          <div className="address-input-row">
            <input
              id="public-address"
              value={address}
              onChange={(event) => {
                const value = event.target.value;
                setAddress(value);
                if (identity && value.trim() !== identity.address) setIdentity(null);
              }}
              placeholder="G… enter a public address or connect Pi"
              autoComplete="off"
              spellCheck={false}
              inputMode="text"
              aria-describedby="address-help"
            />
            <button className="button-secondary" type="submit" disabled={loading || !address.trim()}>
              <RefreshCw size={16} className={loading ? "spin" : ""} /> {loading ? "Reading…" : "Inspect account"}
            </button>
          </div>
          <small id="address-help">The selected network is always explicit. Mainnet and Testnet queries never fall back to one another.</small>
        </form>

        {error && <div className="message error" role="alert"><CircleAlert size={17} />{error}</div>}
        {notice && <div className="message notice" role="status">{notice}</div>}

        {summary ? (
          <div className="account-view">
            <div className="account-heading">
              <div><span className="eyebrow">{networkName(summary.network).toUpperCase()} · {summary.source}</span><h3>{summary.addressMasked}</h3></div>
              <div className="account-actions">
                <button
                  type="button"
                  className="privacy-toggle"
                  aria-pressed={privacyHidden}
                  aria-label={privacyHidden ? "Show wallet values for this session" : "Hide wallet values"}
                  onClick={() => setPrivacyHidden(current => !current)}
                >
                  {privacyHidden ? <Eye size={15} /> : <EyeOff size={15} />}
                  {privacyHidden ? "Show values" : "Hide values"}
                </button>
                <span className={"status-chip " + summary.status}>{summary.status === "connected" ? "Ledger available" : "Partial data"}</span>
              </div>
            </div>
            <div className="metric-grid">
              <article className="metric-card featured">
                <span className="metric-label">Native Pi balance</span>
                <strong>{summary.nativeBalancePi === null ? "Unavailable" : formatPrivateValue(summary.nativeBalancePi, privacyHidden)}</strong>
                <small>Pi · public Horizon record</small>
              </article>
              <article className="metric-card">
                <span className="metric-label">Account sequence</span>
                <strong>{formatPrivateValue(summary.sequence, privacyHidden)}</strong>
                <small>Ledger account metadata</small>
              </article>
              <article className="metric-card">
                <span className="metric-label">Subentries</span>
                <strong>{formatPrivateValue(summary.subentryCount, privacyHidden)}</strong>
                <small>Account structure</small>
              </article>
              <article className="metric-card">
                <span className="metric-label">Last modified ledger</span>
                <strong>{formatPrivateValue(summary.lastModifiedLedger, privacyHidden)}</strong>
                <small>Latest account change</small>
              </article>
            </div>
            <div className="points-panel">
              <div><span className="points-symbol pfo-symbol">PFO</span><span><strong>PFO</strong><small>Internal creator / economy accounting</small></span><em>Ledger connection pending</em></div>
              <div><span className="points-symbol pfos-symbol">PFOs</span><span><strong>PFOs</strong><small>Internal contribution points</small></span><em>Ledger connection pending</em></div>
              <p>PFO and PFOs are displayed separately from Pi. Their balances will appear only after an authorized connection to the internal points ledger; no placeholder or estimated balance is shown here.</p>
            </div>
            <div className="operations-heading"><div><span className="eyebrow">PUBLIC ACTIVITY</span><h3>Recent operations</h3></div><span>{summary.recentOperations.length} records</span></div>
            {summary.recentOperations.length ? (
              <div className="operations-list">
                {summary.recentOperations.map((item, index) => (
                  <div className="operation-row" key={(item.createdAt || "unknown") + "-" + index}>
                    <span className={"operation-icon " + item.direction}><ArrowUpRight size={17} /></span>
                    <div className="operation-main"><strong>{item.type.replaceAll("_", " ")}</strong><small>{item.direction.replaceAll("_", " ")} · {formatDate(item.createdAt)}</small></div>
                    <div className="operation-value"><strong>{item.amountPi === null ? "—" : formatPrivateValue(item.amountPi, privacyHidden) + " Pi"}</strong><small>{item.successful === null ? "Status unavailable" : item.successful ? "Successful" : "Unsuccessful"}</small></div>
                  </div>
                ))}
              </div>
            ) : <p className="empty-state">No recent operations were returned for this public account on the selected network.</p>}
            <p className="privacy-note">Numeric balances and activity amounts are hidden by default. The display control lasts only for this page session and is not saved in browser storage. {summary.privacy}</p>
          </div>
        ) : (
          <div className="empty-state initial-state">
            <span className="empty-icon"><Wallet size={26} /></span>
            <strong>Your account view is ready</strong>
            <p>Connect from Pi Browser or enter a public address to read its ledger. No wallet secret or payment authorization is required.</p>
          </div>
        )}
      </section>

      <footer className="footer">
        <span>FORESIGHT PATHS · PFO WALLET</span>
        <span>Pi is the settlement asset. PFO / PFOs are separate internal points.</span>
      </footer>
    </main>
  );
}
