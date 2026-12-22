"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Flags, SaveButtons, StrategyToggle, Verdict } from "@/components/bits";
import { useMarket } from "@/components/market";
import { reason, STRATEGY_LABEL } from "@/lib/explain";
import { calcFlip, calcRental, withRepairOverrun } from "@/lib/finance";
import { count, orMissing, percent, usd } from "@/lib/format";
import { rankDeals } from "@/lib/rank";

type Line = [label: string, value: string, how?: string, kind?: "total"];

function Math_({ lines }: { lines: Line[] }) {
  return (
    <table className="math"><tbody>
      {lines.map(([label, value, how, kind]) => (
        <tr key={label} className={kind}><th scope="row">{label}{how && <small>{how}</small>}</th><td>{value}</td></tr>
      ))}
    </tbody></table>
  );
}

export default function DealPage() {
  const { id } = useParams<{ id: string }>();
  const { deals, market, strategy: s, assumptions: a } = useMarket();
  const [overrun, setOverrun] = useState(0);
  const deal = deals.find((d) => d.listing.id === id);
  if (!deal) return <section className="empty"><h1>Listing not found</h1><Link className="btn" href="/">Back to this week</Link></section>;

  const l = deal.listing;
  const memo = market.memos[l.id];
  const position = rankDeals(deals, s).find((r) => r.listing.id === id)!;
  const total = rankDeals(deals, s).filter((r) => r.rank).length;
  const what = withRepairOverrun(l, overrun);
  const flip = calcFlip(what, a);
  const rental = calcRental(what, a);
  const blocked = deal.flags.some((f) => f.severity === "blocker" && f.blocks.includes(s));
  const result = s === "flip" ? flip?.profit : rental?.annualCashFlow;

  const flipLines: Line[] = flip ? [
    ["Asking price", usd(flip.purchase), "from the listing"],
    ["Buying costs", usd(flip.buyClosing), `${a.buyClosingPct}% of price`],
    ["Repairs", usd(flip.repairs), overrun ? `estimate + ${overrun}%` : "estimate from the listing"],
    ["Repair buffer", usd(flip.repairBuffer), `${a.repairBufferPct}% of repairs`],
    ["Holding costs", usd(flip.holding), `${a.holdingPctPerMonth}% of price × ${a.holdingMonths} months`],
    ["Total cost", usd(flip.totalCost), undefined, "total"],
    ["After-repair value", usd(flip.resaleValue), "estimate from the listing"],
    ["Selling costs", usd(-flip.sellingCosts), `${a.sellingCostPct}% of resale value`],
    ["Money from the sale", usd(flip.netSale), undefined, "total"],
    ["Profit", usd(flip.profit), "sale money − total cost", "total"],
    ["Return on cost", percent(flip.roi), "profit ÷ total cost"],
    ["70% rule", flip.meets70Rule ? "Passes" : "Fails", `most to pay: 70% of after-repair value − repairs = ${usd(flip.maxOffer70)}`],
  ] : [];
  const rentalLines: Line[] = rental ? [
    ["Yearly rent", usd(rental.annualRent), "monthly rent estimate × 12"],
    ["Expenses", usd(-rental.operatingExpenses), `${a.rentExpensePct}% of rent: tax, insurance, upkeep, vacancy`],
    ["Net operating income", usd(rental.noi), undefined, "total"],
    ["Loan payments", usd(-rental.annualDebtService), `${usd(rental.loanAmount)} at ${a.interestRatePct}% for ${a.loanYears} years`],
    ["Yearly cash flow", usd(rental.annualCashFlow), undefined, "total"],
    ["Cash invested", usd(rental.cashInvested), `${a.downPaymentPct}% down + ${a.buyClosingPct}% buying costs + repairs`],
    ["Cash-on-cash return", percent(rental.cashOnCash), "yearly cash flow ÷ cash invested"],
    ["Cap rate", percent(rental.capRate), "net operating income ÷ (price + repairs)"],
    ["Gross rent yield", percent(rental.grossYield), "yearly rent ÷ price"],
  ] : [];

  return (
    <div className="deal">
      <Link href="/" className="back">← This week</Link>
      <section className="intro">
        <h1>{l.address}</h1>
        <p className="muted">{l.city}, {l.state} {l.zip} · {l.property_type} · {l.id} · {l.status}</p>
        <StrategyToggle />
        <div className="verdict-line"><Verdict deal={deal} strategy={s} />
          <span>{position.rank ? `#${position.rank} of ${total} for "${STRATEGY_LABEL[s].toLowerCase()}"` : "Not ranked"}</span></div>
        <p className="lead">{blocked ? deal.flags.find((f) => f.severity === "blocker" && f.blocks.includes(s))!.message : reason(deal, s)}</p>
        <SaveButtons id={l.id} />
      </section>

      <div className="columns">
        <section>
          <h2>The math</h2>
          {(s === "flip" ? flip : rental) && !blocked ? <>
            <div className="whatif">
              <label htmlFor="overrun">What if repairs cost <b>{overrun}%</b> more?</label>
              <input id="overrun" type="range" min={0} max={100} step={10} value={overrun} onChange={(e) => setOverrun(Number(e.target.value))} />
              <output className={result! > 0 ? "pos" : "neg"}>{usd(result!)} {s === "flip" ? "profit" : "a year"}</output>
            </div>
            <Math_ lines={s === "flip" ? flipLines : rentalLines} />
            <p className="muted">Percentages come from your <Link href="/assumptions">assumptions</Link>.</p>
          </> : <p>We don&apos;t guess missing numbers. Get the data below, then judge this one.</p>}
        </section>

        <div>
          {deal.flags.length > 0 && <section><h2>Data to check</h2><Flags flags={deal.flags} /></section>}
          {memo && (
            <section className="memo">
              <h2>The case against</h2>
              <p>{memo.concern}</p>
              <p><b>Ask the agent:</b> {memo.question}</p>
              <p className="muted">Written by AI ({memo.model}). Code matched every number to this listing. The opinion is not checked.</p>
            </section>
          )}
          <section>
            <h2>Listing facts</h2>
            <Math_ lines={[
              ["Asking price", orMissing(l.list_price)],
              ["After-repair value", orMissing(l.arv_estimate), "estimate"],
              ["Repairs", orMissing(l.repair_estimate), "estimate"],
              ["Monthly rent", orMissing(l.rent_estimate_monthly), "estimate"],
              ["Beds / baths", `${l.beds ?? "?"} / ${l.baths ?? "?"}`],
              ["Size", l.sqft ? `${count(l.sqft)} sq ft` : "missing"],
              ["Year built", String(l.year_built ?? "missing")],
              ["Days listed", String(l.days_listed)],
              ["Source", l.source],
            ]} />
          </section>
        </div>
      </div>
    </div>
  );
}
