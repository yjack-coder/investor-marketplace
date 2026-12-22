import type { Listing, Strategy } from "./types";

/**
 * Data checks. Three levels:
 *  - blocker: the deal cannot be ranked for that strategy
 *  - verify:  it can be ranked, but this input could change the answer
 *  - note:    useful to know, does not touch the ranking
 */
export type Severity = "blocker" | "verify" | "note";

export interface Flag {
  code: string;
  severity: Severity;
  message: string;
  /** Which strategies a blocker stops. Empty for the other levels. */
  blocks: Strategy[];
}

const usd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const missing = (n: number | null) => n === null || !Number.isFinite(n) || n <= 0;

/** Same street address and ZIP, ignoring case, punctuation and spacing. */
export function addressKey(l: Pick<Listing, "address" | "zip">): string {
  return `${l.address.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}|${l.zip}`;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface BatchContext {
  medianArvPerSqft: number | null;
  duplicates: Map<string, Listing[]>;
}

export function buildContext(listings: Listing[]): BatchContext {
  const ratios = listings
    .filter((l) => !missing(l.arv_estimate) && !missing(l.sqft))
    .map((l) => l.arv_estimate! / l.sqft!);
  const duplicates = new Map<string, Listing[]>();
  for (const l of listings) {
    const k = addressKey(l);
    duplicates.set(k, [...(duplicates.get(k) ?? []), l]);
  }
  return { medianArvPerSqft: median(ratios), duplicates };
}

export function checkListing(l: Listing, ctx: BatchContext): Flag[] {
  const flags: Flag[] = [];
  const add = (code: string, severity: Severity, message: string, blocks: Strategy[] = []) =>
    flags.push({ code, severity, message, blocks });

  // Blockers: a needed number is not there.
  if (missing(l.list_price)) add("no-price", "blocker", "No asking price. Nothing can be calculated.", ["flip", "rental"]);
  if (l.repair_estimate === null) add("no-repairs", "blocker", "No repair estimate. Get a contractor quote first.", ["flip", "rental"]);
  if (missing(l.arv_estimate)) add("no-arv", "blocker", "No after-repair value, so a resale profit cannot be calculated.", ["flip"]);
  if (missing(l.rent_estimate_monthly)) add("no-rent", "blocker", "No rent estimate, so a rental return cannot be calculated.", ["rental"]);

  // Blocker: a value so high that it is almost certainly a typo. Without this rule, one extra
  // zero puts a bad record at the top of the list.
  if (!missing(l.arv_estimate) && !missing(l.list_price) && l.repair_estimate !== null &&
      l.arv_estimate! > (l.list_price! + l.repair_estimate) * 2.5)
    add("arv-implausible", "blocker",
      `After-repair value (${usd(l.arv_estimate!)}) is more than 2.5 times price plus repairs. That is probably a typo, so resale is not ranked.`, ["flip"]);

  // Verify: the number is there, but it looks wrong.
  if (l.repair_estimate === 0)
    add("zero-repairs", "verify", "Repair estimate is $0. That is rare. Confirm it means move-in ready, not unknown.");
  if (!missing(l.arv_estimate) && !missing(l.list_price) && l.arv_estimate! < l.list_price!)
    add("arv-below-price", "verify", "After-repair value is lower than the asking price. One of the two is probably wrong.");
  if (!missing(l.arv_estimate) && !missing(l.sqft) && ctx.medianArvPerSqft) {
    const ratio = l.arv_estimate! / l.sqft!;
    if (ratio > ctx.medianArvPerSqft * 2 && !flags.some((f) => f.code === "arv-implausible"))
      add("arv-per-sqft-high", "verify",
        `After-repair value is ${usd(ratio)} per sq ft. The middle of this week's list is ${usd(ctx.medianArvPerSqft)}. Check the value or the size.`);
  }
  if (!missing(l.sqft) && l.beds && l.sqft! / l.beds < 275)
    add("too-small-for-beds", "verify",
      `${l.beds} bedrooms in ${l.sqft!.toLocaleString("en-US")} sq ft is very tight. The size or the bedroom count may be wrong.`);
  if (!missing(l.rent_estimate_monthly) && !missing(l.list_price) && l.rent_estimate_monthly! / l.list_price! > 0.025)
    add("rent-too-high", "verify", "Monthly rent is above 2.5% of the price. That is unusually high. Check local rents.");
  const twins = ctx.duplicates.get(addressKey(l)) ?? [];
  if (twins.length > 1) {
    const others = twins.filter((t) => t.id !== l.id)
      .map((t) => `${t.id} (${t.source}, ${t.list_price ? usd(t.list_price) : "no price"})`);
    add("duplicate", "verify", `Same address also listed as ${others.join(", ")}. Confirm which record is right.`);
  }
  if (l.status === "New" && l.days_listed > 30)
    add("new-but-old", "verify", `Marked "New" but listed ${l.days_listed} days ago. Ask if it is still available.`);

  // Notes
  if (l.status === "Pending") add("pending", "note", "Another buyer has an offer in. Not ranked unless you include pending listings.");
  if (l.status !== "New" && l.days_listed > 60)
    add("slow-seller", "note", `${l.days_listed} days on the market. The seller may accept a lower offer, or others found a problem.`);
  return flags;
}

export const isBlocked = (flags: Flag[], s: Strategy) => flags.some((f) => f.severity === "blocker" && f.blocks.includes(s));
