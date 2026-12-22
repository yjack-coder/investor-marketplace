import type { Listing } from "./types";

/**
 * The AI writes the case against each deal. This file decides whether we show it.
 * Every number in the text must match a fact on the listing, with the right unit.
 * Memos may only use facts that do not depend on Maya's assumptions, so a memo
 * cannot go stale when she changes one. The check runs again each time a memo is shown.
 */
export interface Memo {
  listingId: string;
  concern: string;
  question: string;
  model: string;
}

type Unit = "usd" | "pct" | "plain";
export interface Fact { name: string; unit: Unit; value: number }

export function listingFacts(l: Listing): Fact[] {
  const facts: Fact[] = [];
  const add = (name: string, unit: Unit, value: number | null | undefined) => {
    if (value !== null && value !== undefined && Number.isFinite(value)) facts.push({ name, unit, value });
  };
  const { list_price: price, arv_estimate: arv, repair_estimate: rep, rent_estimate_monthly: rent, sqft } = l;
  add("asking price", "usd", price);
  add("after-repair value", "usd", arv);
  add("repair estimate", "usd", rep);
  add("monthly rent", "usd", rent);
  add("bedrooms", "plain", l.beds);
  add("bathrooms", "plain", l.baths);
  add("square feet", "plain", sqft);
  add("year built", "plain", l.year_built);
  add("lot square feet", "plain", l.lot_sqft);
  add("days listed", "plain", l.days_listed);
  if (price && sqft) add("price per sq ft", "usd", price / sqft);
  if (arv && sqft) add("after-repair value per sq ft", "usd", arv / sqft);
  if (rep && sqft) add("repairs per sq ft", "usd", rep / sqft);
  if (price && rep !== null) add("price plus repairs", "usd", price + rep);
  if (price && rep) add("repairs as a share of price", "pct", (rep / price) * 100);
  if (price && arv && rep !== null) {
    // A loss gets its own positive fact. Written as "$-22,000", the AI copied it and failed the check.
    const spread = arv - price - rep;
    if (spread >= 0) add("gross spread (value minus price minus repairs)", "usd", spread);
    else add("shortfall (price plus repairs is above after-repair value by)", "usd", -spread);
  }
  if (rent) add("annual rent", "usd", rent * 12);
  if (rent && price) add("monthly rent as a share of price", "pct", (rent / price) * 100);
  if (rent && price) add("annual rent as a share of price", "pct", ((rent * 12) / price) * 100);
  return facts;
}

export interface NumberInText { raw: string; unit: Unit; value: number; decimals: number }

export function extractNumbers(text: string): NumberInText[] {
  const out: NumberInText[] = [];
  const re = /(\$)?(\d[\d,]*(?:\.\d+)?)\s*(k\b|K\b|%|percent\b)?/g;
  for (const m of text.matchAll(re)) {
    const digits = m[2].replace(/,/g, "");
    const thousand = m[3]?.toLowerCase() === "k";
    const unit: Unit = m[1] || thousand ? "usd" : m[3] ? "pct" : "plain";
    const decimals = digits.split(".")[1]?.length ?? 0;
    out.push({ raw: m[0].trim(), unit, value: Number(digits) * (thousand ? 1000 : 1), decimals });
  }
  return out;
}

/** A number passes only if some fact with the same unit rounds to exactly what was written. */
export function verifyMemo(memo: Pick<Memo, "concern" | "question">, l: Listing): { ok: boolean; bad: string[]; checked: number } {
  const facts = listingFacts(l);
  const numbers = extractNumbers(`${memo.concern} ${memo.question}`);
  const bad = numbers
    .filter((n) => !facts.some((f) => f.unit === n.unit && Math.abs(f.value - n.value) <= 0.5 * 10 ** -n.decimals + 1e-9))
    .map((n) => n.raw);
  return { ok: bad.length === 0, bad, checked: numbers.length };
}
