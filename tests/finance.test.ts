import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS as A, parseAssumptions } from "../src/lib/assumptions";
import { calcFlip, calcRental, monthlyPayment, withRepairOverrun } from "../src/lib/finance";

// P021 from the seed data. Expected values were worked out step by step outside the code, not copied from its output.
const p021 = { list_price: 189000, arv_estimate: 360000, repair_estimate: 27000, rent_estimate_monthly: 3840 };

describe("renovate and resell", () => {
  it("matches the worked example for P021", () => {
    const r = calcFlip(p021, A)!;
    expect(r.buyClosing).toBeCloseTo(3780); // 189,000 x 2%
    expect(r.repairBuffer).toBeCloseTo(2700); // 27,000 x 10%
    expect(r.holding).toBeCloseTo(11340); // 189,000 x 1% x 6
    expect(r.totalCost).toBeCloseTo(233820);
    expect(r.netSale).toBeCloseTo(331200); // 360,000 x 92%
    expect(r.profit).toBeCloseTo(97380);
    expect(r.roi).toBeCloseTo(0.41647, 4);
    expect(r.spread).toBe(144000);
  });

  it("applies the 70% rule at the exact boundary", () => {
    const base = { arv_estimate: 200000, repair_estimate: 40000 };
    expect(calcFlip({ ...base, list_price: 100000 }, A)!.meets70Rule).toBe(true);
    expect(calcFlip({ ...base, list_price: 100001 }, A)!.meets70Rule).toBe(false);
  });

  it("reports a loss as a negative profit", () => {
    expect(calcFlip({ list_price: 256000, arv_estimate: 275000, repair_estimate: 41000 }, A)!.profit).toBeLessThan(0);
  });

  it("returns null, not zero, when an input is missing", () => {
    expect(calcFlip({ ...p021, arv_estimate: null }, A)).toBeNull();
    expect(calcFlip({ ...p021, repair_estimate: null }, A)).toBeNull();
    expect(calcFlip({ ...p021, list_price: 0 }, A)).toBeNull();
  });
});

describe("buy and rent", () => {
  it("matches the published payment on a $100,000 loan at 6% for 30 years", () => {
    expect(monthlyPayment(100000, 6, 30)).toBeCloseTo(599.55, 2);
  });

  it("handles a zero rate and an all-cash purchase", () => {
    expect(monthlyPayment(36000, 0, 30)).toBeCloseTo(100);
    expect(monthlyPayment(0, 7, 30)).toBe(0);
    const cash = calcRental(p021, { ...A, downPaymentPct: 100 })!;
    expect(cash.annualDebtService).toBe(0);
    expect(cash.annualCashFlow).toBeCloseTo(cash.noi);
  });

  it("matches the worked example for P021", () => {
    const r = calcRental(p021, A)!;
    expect(r.annualRent).toBe(46080); // 3,840 x 12
    expect(r.noi).toBeCloseTo(25344); // 46,080 x 55%
    expect(r.capRate).toBeCloseTo(25344 / 216000, 6); // 11.7%
    expect(r.loanAmount).toBe(141750);
    expect(r.cashInvested).toBeCloseTo(47250 + 3780 + 27000);
    // Payment factor for 7%, 30 years is 6.65302 per $1,000 a month.
    expect(r.annualDebtService).toBeCloseTo(141.75 * 6.65302 * 12, 0);
    expect(r.cashOnCash).toBeCloseTo((25344 - 11316.79) / 78030, 3);
  });

  it("keeps the loan out of the cap rate", () => {
    expect(calcRental(p021, { ...A, interestRatePct: 12 })!.capRate).toBe(calcRental(p021, A)!.capRate);
  });

  it("returns null when rent is missing", () => {
    expect(calcRental({ ...p021, rent_estimate_monthly: null }, A)).toBeNull();
  });
});

describe("inputs", () => {
  it("repair overrun lowers the profit by the overrun plus its buffer", () => {
    const d = calcFlip(p021, A)!.profit - calcFlip(withRepairOverrun(p021, 20), A)!.profit;
    expect(d).toBeCloseTo(27000 * 0.2 * 1.1);
  });

  it("falls back to defaults when saved assumptions are damaged", () => {
    expect(parseAssumptions({ interestRatePct: "abc" })).toEqual(A);
    expect(parseAssumptions({ interestRatePct: 900 })).toEqual(A);
    expect(parseAssumptions(null)).toEqual(A);
    expect(parseAssumptions({ interestRatePct: 6 }).interestRatePct).toBe(6);
  });
});
