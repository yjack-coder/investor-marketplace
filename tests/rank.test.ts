import { describe, expect, it } from "vitest";
import raw from "../data/listings.json";
import { DEFAULT_ASSUMPTIONS as A } from "../src/lib/assumptions";
import { buildContext, checkListing, median } from "../src/lib/checks";
import { analyze, rankDeals, topPicks } from "../src/lib/rank";
import type { Listing } from "../src/lib/types";

const listings = raw as Listing[];
const deals = analyze(listings, A);
const byId = (id: string) => deals.find((d) => d.listing.id === id)!;
const codes = (id: string) => byId(id).flags.map((f) => f.code);

describe("data checks", () => {
  it("catches each planted problem", () => {
    expect(codes("P032")).toContain("no-arv");
    expect(codes("P033")).toContain("no-rent");
    expect(codes("P034")).toContain("zero-repairs");
    expect(codes("P035")).toContain("no-repairs");
    expect(codes("P036")).toContain("arv-implausible");
    expect(codes("P040")).toContain("no-price");
  });
  it("links duplicate addresses in both directions, whatever the punctuation", () => {
    expect(codes("P023")).toContain("duplicate");
    expect(codes("P031")).toContain("duplicate");
  });
  it("catches contradictions already in the seed data", () => {
    expect(codes("P023")).toContain("new-but-old");
    expect(codes("P029")).toContain("too-small-for-beds");
  });
  it("leaves a normal listing clean", () => expect(codes("P037")).toEqual([]));
  it("computes a median and survives an empty batch", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(checkListing(listings[0], buildContext([]))).toEqual([]);
  });
});

describe("ranking", () => {
  const flip = rankDeals(deals, "flip");
  const rental = rankDeals(deals, "rental");

  it("never ranks a deal that is blocked, pending or losing money", () => {
    for (const r of [...flip, ...rental]) {
      if (r.rank === null) continue;
      expect(r.listing.status).not.toBe("Pending");
      expect(r.sortValue!).toBeGreaterThan(0);
    }
    expect(flip.find((r) => r.listing.id === "P036")!.exclusion).toBe("blocked");
  });
  it("still ranks a listing for the strategy that has its numbers", () => {
    expect(rental.find((r) => r.listing.id === "P032")!.exclusion).not.toBe("blocked");
    expect(flip.find((r) => r.listing.id === "P033")!.rank).not.toBeNull();
  });
  it("sorts by the return after a repair overrun", () => {
    const v = flip.filter((r) => r.rank).map((r) => r.sortValue!);
    expect(v).toEqual([...v].sort((a, b) => b - a));
  });
  it("does not show the same house twice in the top picks", () => {
    const ids = topPicks(flip).map((r) => r.listing.id);
    expect(ids).toHaveLength(3);
    expect(ids).toEqual(["P023", "P021", "P004"]);
    expect(topPicks(flip).map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(flip.find((r) => r.listing.id === "P031")!.exclusion).toBe("duplicate");
  });
  it("keeps every listing visible", () => expect(flip).toHaveLength(listings.length));
  it("includes pending listings only on request", () => {
    expect(rankDeals(deals, "flip", { includePending: true }).find((r) => r.listing.id === "P022")!.rank).not.toBeNull();
  });
});
