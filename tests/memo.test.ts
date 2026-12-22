import { describe, expect, it } from "vitest";
import listings from "../data/listings.json";
import { extractNumbers, verifyMemo } from "../src/lib/memo";
import type { Listing } from "../src/lib/types";

const p021 = (listings as Listing[]).find((l) => l.id === "P021")!;
const check = (concern: string) => verifyMemo({ concern, question: "" }, p021);

describe("AI memo number check", () => {
  it("accepts facts and correctly rounded derived facts", () => {
    expect(check("Asking $189,000 for 3,113 sq ft, about $61 per sq ft. Repairs are 14.3% of price.").bad).toEqual([]);
  });
  it("rejects an invented number", () => expect(check("Repairs could reach $45,000.").bad).toEqual(["$45,000"]));
  it("rejects a near miss", () => expect(check("The after-repair value is $361,000.").ok).toBe(false));
  it("rejects the right number with the wrong unit", () => {
    expect(check("Built 1973, listed 46 days.").ok).toBe(true);
    expect(check("Costs $46 a day.").ok).toBe(false);
    expect(check("A 46% drop.").ok).toBe(false);
  });
  it("reads $27k as 27,000", () => {
    expect(extractNumbers("$27k")[0]).toMatchObject({ unit: "usd", value: 27000 });
    expect(check("Only $27k of repairs.").ok).toBe(true);
  });
});
