"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Flags, SaveButtons, StrategyToggle, Verdict } from "@/components/bits";
import { useMarket } from "@/components/market";
import { exclusionText, rankingRule, reason } from "@/lib/explain";
import { percent, usd, usdShort } from "@/lib/format";
import { rankDeals, topPicks, type RankedDeal } from "@/lib/rank";
import type { Strategy } from "@/lib/types";

/** Always the number that sets the order, so the list never looks out of order. */
const headline = (r: RankedDeal, s: Strategy) => ({
  big: r.sortValue === null ? "–" : percent(r.sortValue, 0),
  small: s === "flip" ? "return, even if repairs run 20% over" : "a year on your cash, even if repairs run 20% over",
});

function PickCard({ r, s }: { r: RankedDeal; s: Strategy }) {
  const h = headline(r, s);
  const l = r.listing;
  const checks = r.flags.filter((f) => f.severity !== "note" && !(f.severity === "blocker" && !f.blocks.includes(s)));
  return (
    <article className="card">
      <div className="card-head">
        <span className="rank">{r.rank}</span>
        <div>
          <h3><Link href={`/deal/${l.id}`}>{l.address}</Link></h3>
          <p className="muted">{l.city}, {l.state} · {l.property_type} · asking {l.list_price ? usd(l.list_price) : "unknown"}</p>
        </div>
      </div>
      <p className="big">{h.big} <small>{h.small}</small></p>
      <p>{reason(r, s)}</p>
      {checks.length > 0 && <><h4>Check before you call</h4><Flags flags={checks} /></>}
      <div className="card-foot">
        <SaveButtons id={l.id} />
        <Link className="more" href={`/deal/${l.id}`}>See the math</Link>
      </div>
    </article>
  );
}

function Row({ r, s }: { r: RankedDeal; s: Strategy }) {
  const { saved, act } = useMarket();
  const l = r.listing;
  const isSaved = saved.some((x) => x.listingId === l.id);
  const h = headline(r, s);
  const toCheck = r.flags.filter((f) => f.severity === "verify").length;
  return (
    <li className="row">
      <Link href={`/deal/${l.id}`} className="row-link">
        <span className="row-rank">{r.rank ?? ""}</span>
        <span className="row-main">
          <b>{l.address}</b>
          <span className="muted">{l.city} · {l.list_price ? usdShort(l.list_price) : "no price"} · {l.beds} bed {l.baths} bath</span>
          {r.exclusion && <span className="why">{exclusionText(r, s)}</span>}
        </span>
        <span className="row-num">
          {r.exclusion !== "blocked" && <b>{h.big}</b>}
          <Verdict deal={r} strategy={s} />
          {toCheck > 0 && <span className="tocheck">{toCheck} to check</span>}
        </span>
      </Link>
      <button className="star" aria-pressed={isSaved} aria-label={`${isSaved ? "Remove" : "Save"} ${l.address}`}
        onClick={() => act(l.id, isSaved ? "remove" : "save")}>{isSaved ? "★" : "☆"}</button>
    </li>
  );
}

export default function Home() {
  const { deals, strategy: s, assumptions } = useMarket();
  const [city, setCity] = useState("");
  const [type, setType] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [cleanOnly, setCleanOnly] = useState(false);
  const [includePending, setIncludePending] = useState(false);

  const cities = useMemo(() => [...new Set(deals.map((d) => d.listing.city))].sort(), [deals]);
  const types = useMemo(() => [...new Set(deals.map((d) => d.listing.property_type))].sort(), [deals]);
  const limit = Number(maxPrice) || Infinity;
  const shown = deals.filter((d) =>
    (!city || d.listing.city === city) &&
    (!type || d.listing.property_type === type) &&
    (limit === Infinity || (d.listing.list_price ?? Infinity) <= limit) &&
    (!cleanOnly || !d.flags.some((f) => f.severity === "verify")));
  const ranked = rankDeals(shown, s, { includePending });
  const top = topPicks(ranked);
  const topIds = new Set(top.map((r) => r.listing.id));
  const worth = ranked.filter((r) => r.exclusion === null);
  const rest = worth.filter((r) => !topIds.has(r.listing.id));
  const groups = [
    { title: "Loses money if repairs run over", rows: ranked.filter((r) => r.exclusion === "loses-money") },
    { title: "Listed twice", rows: ranked.filter((r) => r.exclusion === "duplicate") },
    { title: "Already pending", rows: ranked.filter((r) => r.exclusion === "pending") },
    { title: "Needs data before you can judge", rows: ranked.filter((r) => r.exclusion === "blocked") },
  ].filter((g) => g.rows.length > 0);
  const filtered = Boolean(city || type || maxPrice || cleanOnly);

  return (
    <>
      <section className="intro">
        <h1>{top.length > 0 ? `Look at ${top.length === 1 ? "this one" : `these ${top.length}`} first` : "Nothing here is worth your time"}</h1>
        <p>{shown.length} listings{filtered ? " match" : " this week"}. {worth.length} still make money if repairs run 20% over.</p>
        <StrategyToggle />
      </section>

      <details className="filters">
        <summary>Narrow the list{filtered ? " (on)" : ""}</summary>
        <div className="filter-grid">
          <label>City<select value={city} onChange={(e) => setCity(e.target.value)}><option value="">All cities</option>{cities.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Type<select value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{types.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Highest price<select value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)}><option value="">Any price</option>{[100000, 150000, 200000, 250000, 300000].map((p) => <option key={p} value={p}>{usd(p)}</option>)}</select></label>
          <label className="check"><input type="checkbox" checked={cleanOnly} onChange={(e) => setCleanOnly(e.target.checked)} /> Hide listings with data to check</label>
          <label className="check"><input type="checkbox" checked={includePending} onChange={(e) => setIncludePending(e.target.checked)} /> Rank pending listings too</label>
          {filtered && <button className="btn" onClick={() => { setCity(""); setType(""); setMaxPrice(""); setCleanOnly(false); }}>Clear filters</button>}
        </div>
      </details>

      {top.length > 0 && <section className="cards" aria-label="Top picks">{top.map((r) => <PickCard key={r.listing.id} r={r} s={s} />)}</section>}
      <p className="rule">{rankingRule(s, assumptions)} <Link href="/assumptions">Change these</Link></p>

      {rest.length > 0 && <section><h2>Next in line</h2><ul className="rows">{rest.map((r) => <Row key={r.listing.id} r={r} s={s} />)}</ul></section>}
      {groups.map((g) => (
        <details key={g.title} className="group">
          <summary>{g.title} <span className="muted">{g.rows.length}</span></summary>
          <ul className="rows">{g.rows.map((r) => <Row key={r.listing.id} r={r} s={s} />)}</ul>
        </details>
      ))}
    </>
  );
}
