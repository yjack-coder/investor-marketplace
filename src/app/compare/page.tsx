"use client";
import Link from "next/link";
import { StrategyToggle, Verdict } from "@/components/bits";
import { useMarket } from "@/components/market";
import { orMissing, percent, usd } from "@/lib/format";
import type { Deal } from "@/lib/rank";

interface Metric { label: string; get: (d: Deal) => number | null; show: (n: number) => string; best: "high" | "low" }

const FLIP: Metric[] = [
  { label: "Profit", get: (d) => d.flip?.profit ?? null, show: usd, best: "high" },
  { label: "Return on cost", get: (d) => d.flip?.roi ?? null, show: percent, best: "high" },
  { label: "Profit if repairs +20%", get: (d) => d.flipStress?.profit ?? null, show: usd, best: "high" },
  { label: "Total cost", get: (d) => d.flip?.totalCost ?? null, show: usd, best: "low" },
];
const RENTAL: Metric[] = [
  { label: "Cash-on-cash", get: (d) => d.rental?.cashOnCash ?? null, show: percent, best: "high" },
  { label: "Cash flow a year", get: (d) => d.rental?.annualCashFlow ?? null, show: usd, best: "high" },
  { label: "Cap rate", get: (d) => d.rental?.capRate ?? null, show: percent, best: "high" },
  { label: "Cash invested", get: (d) => d.rental?.cashInvested ?? null, show: usd, best: "low" },
];

export default function ComparePage() {
  const { deals, saved, strategy: s, act } = useMarket();
  const items = saved
    .map((x) => ({ ...x, deal: deals.find((d) => d.listing.id === x.listingId) }))
    .filter((x): x is typeof x & { deal: Deal } => Boolean(x.deal))
    .sort((x, y) => (x.pickSlot ?? 9) - (y.pickSlot ?? 9));
  const picks = items.filter((x) => x.pickSlot).length;
  if (items.length === 0)
    return <section className="empty"><h1>Nothing saved yet</h1><p>Save a few listings, then compare them here and choose your 3.</p><Link className="btn primary" href="/">See this week</Link></section>;

  const isBlocked = (d: Deal) => d.flags.some((f) => f.severity === "blocker" && f.blocks.includes(s));
  const metrics = s === "flip" ? FLIP : RENTAL;
  return (
    <>
      <section className="intro">
        <h1>{picks === 3 ? "Your 3 are set" : `Choose ${3 - picks} more`}</h1>
        <p>{items.length} saved, {picks} picked. The best number in each row is marked.</p>
        <StrategyToggle />
      </section>
      <div className="scroll">
        <table className="compare">
          <thead><tr><th scope="col"><span className="sr">Measure</span></th>
            {items.map(({ deal: d, pickSlot }) => (
              <th key={d.listing.id} scope="col" className={pickSlot ? "is-pick" : ""}>
                <Link href={`/deal/${d.listing.id}`}>{d.listing.address}</Link>
                <span className="muted">{d.listing.city}</span>
              </th>))}
          </tr></thead>
          <tbody>
            <tr><th scope="row">My 3</th>{items.map(({ deal: d, pickSlot }) => (
              <td key={d.listing.id}><button className={`btn small ${pickSlot ? "picked" : "primary"}`} aria-pressed={Boolean(pickSlot)} disabled={!pickSlot && picks >= 3}
                onClick={() => act(d.listing.id, pickSlot ? "unpick" : "pick")}>{pickSlot ? "✓ Picked" : "Pick"}</button></td>))}</tr>
            <tr><th scope="row">Verdict</th>{items.map(({ deal: d }) => <td key={d.listing.id}><Verdict deal={d} strategy={s} /></td>)}</tr>
            {metrics.map((m) => {
              const values = items.map(({ deal }) => (isBlocked(deal) ? null : m.get(deal)));
              const known = values.filter((v): v is number => v !== null);
              const best = known.length > 1 ? (m.best === "high" ? Math.max(...known) : Math.min(...known)) : null;
              return <tr key={m.label}><th scope="row">{m.label}</th>{values.map((v, i) => (
                <td key={items[i].listingId} className={v !== null && v === best ? "best" : ""}>{v === null ? "missing data" : m.show(v)}</td>))}</tr>;
            })}
            <tr><th scope="row">Asking price</th>{items.map(({ deal: d }) => <td key={d.listing.id}>{orMissing(d.listing.list_price)}</td>)}</tr>
            <tr><th scope="row">Repairs</th>{items.map(({ deal: d }) => <td key={d.listing.id}>{orMissing(d.listing.repair_estimate)}</td>)}</tr>
            <tr><th scope="row">Days listed</th>{items.map(({ deal: d }) => <td key={d.listing.id}>{d.listing.days_listed}</td>)}</tr>
            <tr><th scope="row">Data to check</th>{items.map(({ deal: d }) => <td key={d.listing.id}>{d.flags.filter((f) => f.severity !== "note").length || "none"}</td>)}</tr>
            <tr><th scope="row"><span className="sr">Remove</span></th>{items.map(({ deal: d }) => <td key={d.listing.id}><button className="link" onClick={() => act(d.listing.id, "remove")}>Remove</button></td>)}</tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
