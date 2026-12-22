"use client";
import Link from "next/link";
import { useState } from "react";
import { useMarket } from "@/components/market";
import { ASSUMPTION_FIELDS, DEFAULT_ASSUMPTIONS, type AssumptionField } from "@/lib/assumptions";
import { STRATEGY_LABEL, THRESHOLDS } from "@/lib/explain";
import { percent } from "@/lib/format";
import { rankDeals, topPicks } from "@/lib/rank";
import type { Strategy } from "@/lib/types";

function Field({ f }: { f: AssumptionField }) {
  const { assumptions, setAssumptions } = useMarket();
  const value = assumptions[f.key];
  const [text, setText] = useState<string | null>(null);
  const parsed = Number(text);
  const invalid = text !== null && (text.trim() === "" || !Number.isFinite(parsed) || parsed < f.min || parsed > f.max);
  return (
    <div className="field">
      <label htmlFor={f.key}>{f.label}<small>{f.help}</small></label>
      <div className="input">
        <input id={f.key} type="number" inputMode="decimal" min={f.min} max={f.max} step={f.step} aria-invalid={invalid}
          value={text ?? value}
          onChange={(e) => {
            setText(e.target.value);
            const n = Number(e.target.value);
            if (e.target.value.trim() !== "" && n >= f.min && n <= f.max) setAssumptions({ ...assumptions, [f.key]: n });
          }}
          onBlur={() => setText(null)} />
        <span>{f.unit}</span>
      </div>
      {invalid && <p className="field-error">Enter a number from {f.min} to {f.max}.</p>}
    </div>
  );
}

export default function AssumptionsPage() {
  const { deals, assumptions, setAssumptions } = useMarket();
  const changed = ASSUMPTION_FIELDS.some((f) => assumptions[f.key] !== DEFAULT_ASSUMPTIONS[f.key]);
  return (
    <>
      <section className="intro">
        <h1>Your assumptions</h1>
        <p>Every return in this app uses these numbers. Changes save by themselves and re-rank the list.</p>
      </section>
      <div className="columns">
        <div>
          {(["Both", "Flip", "Rental"] as const).map((g) => (
            <section key={g}>
              <h2>{g === "Both" ? "Buying" : g === "Flip" ? STRATEGY_LABEL.flip : STRATEGY_LABEL.rental}</h2>
              {ASSUMPTION_FIELDS.filter((f) => f.group === g).map((f) => <Field key={f.key} f={f} />)}
            </section>
          ))}
          <button className="btn" disabled={!changed} onClick={() => setAssumptions(DEFAULT_ASSUMPTIONS)}>Reset to defaults</button>
        </div>
        <div className="sticky">
          <section>
            <h2>Top 3 with these numbers</h2>
            {(["flip", "rental"] as Strategy[]).map((s) => (
              <div key={s} className="preview"><h3>{STRATEGY_LABEL[s]}</h3>
                <ol>{topPicks(rankDeals(deals, s)).map((r) => (
                  <li key={r.listing.id}><Link href={`/deal/${r.listing.id}`}>{r.listing.address}</Link> <b>{percent(r.sortValue!)}</b></li>))}</ol>
              </div>
            ))}
            <p className="muted">Returns shown here assume repairs run 20% over.</p>
          </section>
          <section>
            <h2>Fixed rules</h2>
            <ul className="plain">
              <li>&ldquo;Strong numbers&rdquo; means at least {percent(THRESHOLDS.flipStrongRoi, 0)} return on cost, or {percent(THRESHOLDS.rentalStrongCoc, 0)} cash-on-cash, after a 20% repair overrun.</li>
              <li>A missing number is never treated as zero. That deal is not ranked.</li>
              <li>An after-repair value above 2.5 × (price + repairs) is treated as a typo.</li>
              <li>Income tax is not included.</li>
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
