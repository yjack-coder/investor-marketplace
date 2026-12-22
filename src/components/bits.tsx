"use client";
import { STRATEGY_LABEL, verdict } from "@/lib/explain";
import type { Flag } from "@/lib/checks";
import type { Deal } from "@/lib/rank";
import type { Strategy } from "@/lib/types";
import { useMarket } from "./market";

export function StrategyToggle() {
  const { strategy, setStrategy } = useMarket();
  return (
    <div className="toggle" role="group" aria-label="What you plan to do with the house">
      {(["flip", "rental"] as Strategy[]).map((s) => (
        <button key={s} aria-pressed={strategy === s} onClick={() => setStrategy(s)}>{STRATEGY_LABEL[s]}</button>
      ))}
    </div>
  );
}

export function Verdict({ deal, strategy }: { deal: Deal; strategy: Strategy }) {
  const v = verdict(deal, strategy);
  return <span className={`verdict ${v.tone}`}>{v.label}</span>;
}

export function Flags({ flags }: { flags: Flag[] }) {
  return (
    <ul className="flags">
      {flags.map((f) => <li key={f.code} className={f.severity}>{f.message}</li>)}
    </ul>
  );
}

export function SaveButtons({ id }: { id: string }) {
  const { saved, act } = useMarket();
  const item = saved.find((s) => s.listingId === id);
  const full = saved.filter((s) => s.pickSlot).length >= 3;
  const picked = Boolean(item?.pickSlot);
  return (
    <div className="actions">
      <button className={`btn ${picked ? "picked" : "primary"}`} aria-pressed={picked} disabled={!picked && full}
        onClick={() => act(id, picked ? "unpick" : "pick")}>
        {picked ? "✓ In my 3" : full ? "3 already picked" : "Add to my 3"}
      </button>
      <button className="btn" aria-pressed={Boolean(item)} onClick={() => act(id, item ? "remove" : "save")}>
        {item ? "Remove" : "Save for later"}
      </button>
    </div>
  );
}
