import { addressKey, buildContext, checkListing, isBlocked, type Flag } from "./checks";
import { calcFlip, calcRental, withRepairOverrun, type FlipResult, type RentalResult } from "./finance";
import type { Assumptions, Listing, Strategy } from "./types";

/** Repairs over budget is the most common way a deal goes wrong, so the ranking assumes it happens. */
export const STRESS_OVERRUN_PCT = 20;

export interface Deal {
  listing: Listing;
  flip: FlipResult | null;
  rental: RentalResult | null;
  flipStress: FlipResult | null;
  rentalStress: RentalResult | null;
  flags: Flag[];
}

export type Exclusion = "blocked" | "pending" | "loses-money" | "duplicate" | null;

export interface RankedDeal extends Deal {
  /** Return after a 20% repair overrun. This single number sets the order. */
  sortValue: number | null;
  exclusion: Exclusion;
  rank: number | null;
}

export function analyze(listings: Listing[], a: Assumptions): Deal[] {
  const ctx = buildContext(listings);
  return listings.map((listing) => {
    const stressed = withRepairOverrun(listing, STRESS_OVERRUN_PCT);
    return {
      listing,
      flip: calcFlip(listing, a),
      rental: calcRental(listing, a),
      flipStress: calcFlip(stressed, a),
      rentalStress: calcRental(stressed, a),
      flags: checkListing(listing, ctx),
    };
  });
}

export function stressedReturn(d: Deal, s: Strategy): number | null {
  return s === "flip" ? d.flipStress?.roi ?? null : d.rentalStress?.cashOnCash ?? null;
}

/**
 * One rule per strategy, no blended score:
 *  1. Leave out deals with a missing input, pending deals, and deals that lose money.
 *  2. Sort the rest by return after a 20% repair overrun.
 *  3. When one house is listed twice, rank the better record and set the other aside.
 *  4. Break ties by fewer "verify" flags, then by id so the order is stable.
 */
export function rankDeals(deals: Deal[], s: Strategy, opts: { includePending?: boolean } = {}): RankedDeal[] {
  const verifyCount = (d: Deal) => d.flags.filter((f) => f.severity === "verify").length;
  const rows = deals.map((d): RankedDeal => {
    const sortValue = stressedReturn(d, s);
    let exclusion: Exclusion = null;
    if (isBlocked(d.flags, s) || sortValue === null) exclusion = "blocked";
    else if (d.listing.status === "Pending" && !opts.includePending) exclusion = "pending";
    else if (sortValue <= 0) exclusion = "loses-money";
    return { ...d, sortValue, exclusion, rank: null };
  });
  const order: Record<string, number> = { ranked: 0, "loses-money": 1, duplicate: 2, pending: 3, blocked: 4 };
  const compare = (x: RankedDeal, y: RankedDeal) =>
    order[x.exclusion ?? "ranked"] - order[y.exclusion ?? "ranked"] ||
    (y.sortValue ?? -Infinity) - (x.sortValue ?? -Infinity) ||
    verifyCount(x) - verifyCount(y) ||
    x.listing.id.localeCompare(y.listing.id);
  rows.sort(compare);
  const seen = new Set<string>();
  for (const r of rows) {
    if (r.exclusion !== null) continue;
    const key = addressKey(r.listing);
    if (seen.has(key)) r.exclusion = "duplicate";
    seen.add(key);
  }
  rows.sort(compare);
  let n = 0;
  for (const r of rows) if (r.exclusion === null) r.rank = ++n;
  return rows;
}

export const topPicks = (ranked: RankedDeal[], n = 3): RankedDeal[] => ranked.filter((r) => r.rank !== null).slice(0, n);
