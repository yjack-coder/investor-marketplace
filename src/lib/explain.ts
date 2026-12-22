import type { Assumptions, Strategy } from "./types";
import { percent, usd } from "./format";
import { STRESS_OVERRUN_PCT, type Deal, type RankedDeal } from "./rank";

export const STRATEGY_LABEL: Record<Strategy, string> = { flip: "Renovate and resell", rental: "Buy and rent" };

/** Plain sentence with the numbers that drive the ranking. Built by code, not by AI. */
export function reason(d: Deal, s: Strategy): string {
  if (s === "flip") {
    if (!d.flip || !d.flipStress) return "Not enough data to calculate a resale profit.";
    const { profit, totalCost } = d.flip;
    return profit > 0
      ? `Put in ${usd(totalCost)}, make about ${usd(profit)}. If repairs run ${STRESS_OVERRUN_PCT}% over, ${d.flipStress.profit > 0 ? `still ${usd(d.flipStress.profit)}` : `lose ${usd(-d.flipStress.profit)}`}.`
      : `Loses about ${usd(-profit)} after all costs.`;
  }
  if (!d.rental) return "Not enough data to calculate a rental return.";
  const { annualCashFlow, cashInvested, capRate } = d.rental;
  return annualCashFlow > 0
    ? `Put in ${usd(cashInvested)} cash, keep about ${usd(annualCashFlow)} a year after the loan. Cap rate ${percent(capRate)}.`
    : `Costs you ${usd(-annualCashFlow)} a year after the loan.`;
}

export type Tone = "good" | "thin" | "bad" | "unknown";

/** The cut-offs are judgment calls, listed on the Assumptions page. */
export const THRESHOLDS = { flipStrongRoi: 0.15, rentalStrongCoc: 0.08 };

export function verdict(d: Deal, s: Strategy): { tone: Tone; label: string } {
  const base = s === "flip" ? d.flip?.roi : d.rental?.cashOnCash;
  const stressed = s === "flip" ? d.flipStress?.roi : d.rentalStress?.cashOnCash;
  const blocked = d.flags.some((f) => f.severity === "blocker" && f.blocks.includes(s));
  if (blocked || base === undefined || stressed === undefined) return { tone: "unknown", label: "Can't judge yet" };
  if (base <= 0) return { tone: "bad", label: "Loses money" };
  if (stressed <= 0) return { tone: "bad", label: "No room for error" };
  const strong = s === "flip" ? THRESHOLDS.flipStrongRoi : THRESHOLDS.rentalStrongCoc;
  return stressed >= strong ? { tone: "good", label: "Strong numbers" } : { tone: "thin", label: "Thin margin" };
}

export function exclusionText(r: RankedDeal, s: Strategy): string {
  if (r.exclusion === "blocked") return r.flags.find((f) => f.severity === "blocker" && f.blocks.includes(s))?.message ?? "Missing data.";
  if (r.exclusion === "duplicate") return r.flags.find((f) => f.code === "duplicate")?.message ?? "Listed twice.";
  if (r.exclusion === "pending") return "Another buyer has an offer in.";
  return reason(r, s);
}

export function rankingRule(s: Strategy, a: Assumptions): string {
  return s === "flip"
    ? `Ranked by profit ÷ total cost, assuming repairs run ${STRESS_OVERRUN_PCT}% over the estimate. Includes ${a.sellingCostPct}% selling costs and ${a.holdingMonths} months of holding costs.`
    : `Ranked by yearly cash flow ÷ cash invested, assuming repairs run ${STRESS_OVERRUN_PCT}% over the estimate. Uses a ${a.downPaymentPct}% down payment at ${a.interestRatePct}% interest.`;
}
