"use client";

import { useState } from "react";
import { connectPiWallet, type ConnectedPiWallet } from "@/lib/pi-sdk-client";

type Summary = {
  status: "connected" | "partial";
  network: "mainnet" | "testnet";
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

export default function WalletWorkspace() {
  const [network, setNetwork] = useState<"mainnet" | "testnet">("mainnet");
  const [address, setAddress] = useState("");
  const [piWallet, setPiWallet] = useState<ConnectedPiWallet | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState("");
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function connectWallet() {
    setConnecting(true);
    setConnectError("");
    setCopied(false);
    try {
      const connected = await connectPiWallet();
      setPiWallet(connected);
    } catch (e) {
      setConnectError(e instanceof Error ? e.message : "Pi Wallet connection failed.");
    } finally {
      setConnecting(false);
    }
  }

  async function copyWalletAddress() {
    if (!piWallet) return;
    try {
      await navigator.clipboard.writeText(piWallet.walletAddress);
      setCopied(true);
    } catch {
      setConnectError("Clipboard access is unavailable. Select and copy the address manually.");
    }
  }

  async function lookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/wallet/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ network, address: address.trim() }),
        cache: "no-store",
        signal: AbortSignal.timeout(9000),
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

  const summary = result && "nativeBalancePi" in result ? result : null;
  const fmt = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "UTC",
        }).format(new Date(value)) + " UTC"
      : "—";

  return (
    <main className="page">
      <header className="top">
        <span className="brand-mark" aria-hidden="true">π</span>
        <span>FORESIGHT PATHS</span>
        <span className="top-divider">/</span>
        <span>PFO WALLET</span>
        <span className="top-spacer" />
        <span className="network-badge"><i /> READ-ONLY MODE</span>
      </header>

      <section className="card">
        <div className="wallet-hero">
          <div>
            <p className="eyebrow">PI NETWORK · PERSONAL WALLET VIEW</p>
            <h1>PFO Wallet</h1>
            <p className="hero-copy">
              Connect your Pi Browser wallet address, inspect public Mainnet or Testnet activity,
              and view native Pi account information. Private keys never enter this application.
            </p>
          </div>
          <div className="wallet-emblem" aria-hidden="true">
            <span>π</span>
            <i />
          </div>
        </div>

        <div className="wallet-connect-card">
          <div className="connect-copy">
            <span className="connect-icon" aria-hidden="true">π</span>
            <div>
              <strong>{piWallet ? "Pi Wallet address connected" : "Connect with Pi Browser"}</strong>
              <span>
                {piWallet
                  ? "Address supplied by the official Pi SDK wallet_address scope."
                  : "Use the official Pi SDK to receive your public wallet address."}
              </span>
            </div>
          </div>
          {piWallet ? (
            <div className="connected-actions">
              <span className="connected-pill"><i /> CONNECTED</span>
              <button type="button" className="secondary-button" onClick={() => void copyWalletAddress()}>
                {copied ? "Copied" : "Copy address"}
              </button>
              <button type="button" className="text-button" onClick={() => setPiWallet(null)}>
                Disconnect
              </button>
            </div>
          ) : (
            <button type="button" className="connect-button" onClick={() => void connectWallet()} disabled={connecting}>
              {connecting ? "Connecting…" : "Connect Pi Wallet"}
            </button>
          )}
        </div>

        {piWallet && (
          <div className="connected-address" aria-live="polite">
            <div>
              <small>{piWallet.username ? "PI USERNAME" : "PUBLIC WALLET ADDRESS"}</small>
              <strong>{piWallet.username ? "@" + piWallet.username : "Pi account"}</strong>
            </div>
            <code>{piWallet.walletAddress.slice(0, 8)}…{piWallet.walletAddress.slice(-8)}</code>
          </div>
        )}
        {connectError && <div className="wallet-error" role="alert">{connectError}</div>}

        <div className="wallet-notice">
          <strong>Read-only account observer</strong>
          <span>
            The Pi SDK connection is used only to display your Pi username and public address.
            The SDK access token and wallet address are not sent to this app's backend or stored.
            Public Horizon lookup below is a separate, explicit action. This portal does not sign,
            send, transfer, withdraw, or modify entitlements.
          </span>
        </div>

        <form className="wallet-form" onSubmit={lookup}>
          <label>
            Network
            <select value={network} onChange={(e) => setNetwork(e.target.value as "mainnet" | "testnet")}>
              <option value="mainnet">Pi Mainnet</option>
              <option value="testnet">Pi Testnet</option>
            </select>
          </label>
          <label>
            Public Pi account address
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="G… (public address only)"
              autoComplete="off"
              spellCheck={false}
              inputMode="text"
            />
          </label>
          <button type="submit" disabled={loading || !address.trim()}>
            {loading ? "Reading Horizon…" : "Inspect public account"}
          </button>
        </form>
        <p className="network-note">
          The network selector chooses the public Horizon data source only. Each Pi app registration
          is locked to one Pi network; separate Testnet and Mainnet app registrations are required
          for production SDK access.
        </p>

        {error && <div className="wallet-error" role="alert">{error}</div>}
        {summary && (
          <section className="wallet-results">
            <div className="wallet-results-head">
              <div>
                <small>{summary.network.toUpperCase()} · {summary.source}</small>
                <h2>{summary.addressMasked}</h2>
              </div>
              <span className={"wallet-status " + summary.status}>{summary.status}</span>
            </div>
            <div className="wallet-metrics">
              <div><small>Native balance</small><strong>{summary.nativeBalancePi ?? "Unavailable"}{summary.nativeBalancePi ? " Pi" : ""}</strong></div>
              <div><small>Sequence</small><strong>{summary.sequence ?? "—"}</strong></div>
              <div><small>Subentries</small><strong>{summary.subentryCount ?? "—"}</strong></div>
              <div><small>Last modified ledger</small><strong>{summary.lastModifiedLedger ?? "—"}</strong></div>
            </div>
            <h2>Recent operations</h2>
            {summary.recentOperations.length ? (
              summary.recentOperations.map((item, index) => (
                <div className="wallet-operation" key={item.createdAt + "-" + index}>
                  <div>
                    <strong>{item.type.replaceAll("_", " ")}</strong>
                    <small>{item.direction} · {fmt(item.createdAt)}</small>
                  </div>
                  <div className="wallet-operation-value">
                    <strong>{item.amountPi === null ? "—" : item.amountPi + " Pi"}</strong>
                    <small>{item.successful === null ? "Status unavailable" : item.successful ? "Successful" : "Unsuccessful"}</small>
                  </div>
                </div>
              ))
            ) : (
              <p>No recent operations were returned by the selected Horizon network.</p>
            )}
            <p className="wallet-privacy">{summary.privacy}</p>
          </section>
        )}
      </section>
      <footer className="wallet-footer">
        <span>PFO WALLET · PUBLIC DATA ONLY</span>
        <span>Pi Mainnet / Pi Testnet · No custody · No signing</span>
      </footer>
    </main>
  );
}
