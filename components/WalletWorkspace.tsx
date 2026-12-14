"use client";
import { useState } from "react";
type Summary = {
  status:"connected"|"partial";network:"mainnet"|"testnet";source:string;addressMasked:string;
  nativeBalancePi:string|null;sequence:string|null;subentryCount:number|null;lastModifiedLedger:number|null;
  recentOperations:Array<{type:string;direction:"incoming"|"outgoing"|"account_related";amountPi:string|null;createdAt:string|null;successful:boolean|null}>;
  privacy:string;
};
type Result = Summary | {status:string;error:string;network?:string};
export default function WalletWorkspace(){
  const [network,setNetwork]=useState<"mainnet"|"testnet">("mainnet");
  const [address,setAddress]=useState("");
  const [result,setResult]=useState<Result|null>(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  async function lookup(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setLoading(true);setError("");setResult(null);
    try{
      const response=await fetch("/api/wallet/summary",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({network,address:address.trim()}),
        cache:"no-store",signal:AbortSignal.timeout(9000)
      });
      const payload=await response.json() as Result;
      if(!response.ok)throw new Error("error" in payload?payload.error:"The selected Pi Horizon request failed.");
      setResult(payload);
    }catch(e){setError(e instanceof Error?e.message:"Wallet lookup unavailable.");}
    finally{setLoading(false);}
  }
  const summary=result&&"nativeBalancePi" in result?result:null;
  const fmt=(value:string|null)=>value?new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"}).format(new Date(value))+" UTC":"—";
  return <main className="page">
    <div className="top">FORESIGHT PATHS · PFO WALLET</div>
    <section className="card">
      <p>READ-ONLY PI ACCOUNT OBSERVER</p><h1>PFO Wallet</h1>
      <p>Inspect a public Pi account and its recent native-asset operations. This workspace does not sign, send, charge, transfer, alter entitlements, or access private keys.</p>
      <div className="wallet-notice"><strong>Public ledger lookup only</strong><span>Pi Browser authentication, private payment history and PFO/PFOs balances are not connected in this isolated portal. The app does not write the address to browser storage or its database; Vercel may process request metadata under its platform logging policy.</span></div>
      <form className="wallet-form" onSubmit={lookup}>
        <label>Network<select value={network} onChange={e=>setNetwork(e.target.value as "mainnet"|"testnet")}><option value="mainnet">Pi Mainnet</option><option value="testnet">Pi Testnet</option></select></label>
        <label>Public Pi account address<input value={address} onChange={e=>setAddress(e.target.value)} placeholder="G… (public address only)" autoComplete="off" spellCheck={false}/></label>
        <button type="submit" disabled={loading||!address.trim()}>{loading?"Reading Horizon…":"Inspect public account"}</button>
      </form>
      {error&&<div className="wallet-error" role="alert">{error}</div>}
      {summary&&<section className="wallet-results">
        <div className="wallet-results-head"><div><small>{summary.network.toUpperCase()} · {summary.source}</small><h2>{summary.addressMasked}</h2></div><span className={"wallet-status "+summary.status}>{summary.status}</span></div>
        <div className="wallet-metrics">
          <div><small>Native balance</small><strong>{summary.nativeBalancePi??"Unavailable"}{summary.nativeBalancePi?" Pi":""}</strong></div>
          <div><small>Sequence</small><strong>{summary.sequence??"—"}</strong></div>
          <div><small>Subentries</small><strong>{summary.subentryCount??"—"}</strong></div>
          <div><small>Last modified ledger</small><strong>{summary.lastModifiedLedger??"—"}</strong></div>
        </div>
        <h2>Recent operations</h2>
        {summary.recentOperations.length?summary.recentOperations.map((item,index)=><div className="wallet-operation" key={item.createdAt+"-"+index}>
          <div><strong>{item.type.replaceAll("_"," ")}</strong><small>{item.direction} · {fmt(item.createdAt)}</small></div>
          <div className="wallet-operation-value"><strong>{item.amountPi===null?"—":item.amountPi+" Pi"}</strong><small>{item.successful===null?"Status unavailable":item.successful?"Successful":"Unsuccessful"}</small></div>
        </div>):<p>No recent operations were returned by the selected Horizon network.</p>}
        <p className="wallet-privacy">{summary.privacy}</p>
      </section>}
    </section>
  </main>;
}
