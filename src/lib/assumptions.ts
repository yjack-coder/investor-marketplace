import { z } from "zod";
import type { Assumptions } from "./types";

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  buyClosingPct: 2,
  sellingCostPct: 8,
  repairBufferPct: 10,
  holdingMonths: 6,
  holdingPctPerMonth: 1,
  rentExpensePct: 45,
  downPaymentPct: 25,
  interestRatePct: 7,
  loanYears: 30,
};

export interface AssumptionField {
  key: keyof Assumptions;
  label: string;
  unit: string;
  help: string;
  min: number;
  max: number;
  step: number;
  group: "Flip" | "Rental" | "Both";
}

export const ASSUMPTION_FIELDS: AssumptionField[] = [
  { key: "buyClosingPct", label: "Buying costs", unit: "% of price", help: "Title, inspection, lender fees.", min: 0, max: 10, step: 0.5, group: "Both" },
  { key: "sellingCostPct", label: "Selling costs", unit: "% of resale value", help: "Agent commission and seller closing costs.", min: 0, max: 15, step: 0.5, group: "Flip" },
  { key: "repairBufferPct", label: "Repair buffer", unit: "% on top of estimate", help: "Money set aside because repair estimates run low.", min: 0, max: 100, step: 5, group: "Flip" },
  { key: "holdingMonths", label: "Months to resell", unit: "months", help: "From purchase to sale.", min: 0, max: 24, step: 1, group: "Flip" },
  { key: "holdingPctPerMonth", label: "Holding cost", unit: "% of price per month", help: "Loan interest, tax, insurance, utilities while you own it.", min: 0, max: 5, step: 0.1, group: "Flip" },
  { key: "rentExpensePct", label: "Rental expenses", unit: "% of rent", help: "Tax, insurance, upkeep, vacancy, management. Not the loan.", min: 0, max: 90, step: 5, group: "Rental" },
  { key: "downPaymentPct", label: "Down payment", unit: "% of price", help: "The rest is borrowed. 100 means an all-cash purchase.", min: 5, max: 100, step: 5, group: "Rental" },
  { key: "interestRatePct", label: "Loan interest rate", unit: "% per year", help: "Fixed rate.", min: 0, max: 20, step: 0.25, group: "Rental" },
  { key: "loanYears", label: "Loan length", unit: "years", help: "Fully amortizing loan.", min: 5, max: 40, step: 5, group: "Rental" },
];

const shape = Object.fromEntries(
  ASSUMPTION_FIELDS.map((f) => [f.key, z.number().min(f.min).max(f.max)]),
) as Record<keyof Assumptions, z.ZodNumber>;

export const assumptionsSchema = z.object(shape);

/** Saved settings may be old or damaged. Fall back to the defaults instead of crashing. */
export function parseAssumptions(raw: unknown): Assumptions {
  const merged = { ...DEFAULT_ASSUMPTIONS, ...(raw && typeof raw === "object" ? raw : {}) };
  const result = assumptionsSchema.safeParse(merged);
  return result.success ? (result.data as Assumptions) : DEFAULT_ASSUMPTIONS;
}
