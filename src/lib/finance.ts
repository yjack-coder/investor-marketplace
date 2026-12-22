import type { Assumptions, Listing } from "./types";

/**
 * All return math lives here. No UI, no database, no rounding.
 * Rounding happens only when a number is displayed.
 */

export interface FlipResult {
  purchase: number;
  buyClosing: number;
  repairs: number;
  repairBuffer: number;
  holding: number;
  totalCost: number;
  resaleValue: number;
  sellingCosts: number;
  netSale: number;
  profit: number;
  /** profit / totalCost */
  roi: number;
  /** ARV - price - repairs, before any other cost. Shown because investors quote it. */
  spread: number;
  /** 70% rule: the most to pay = 70% of ARV minus repairs. */
  maxOffer70: number;
  meets70Rule: boolean;
}

export interface RentalResult {
  annualRent: number;
  operatingExpenses: number;
  /** Net operating income: rent after expenses, before the loan. */
  noi: number;
  allInCost: number;
  /** noi / (price + repairs) */
  capRate: number;
  /** annual rent / price */
  grossYield: number;
  loanAmount: number;
  annualDebtService: number;
  annualCashFlow: number;
  cashInvested: number;
  /** annualCashFlow / cashInvested */
  cashOnCash: number;
}

const pct = (n: number) => n / 100;

type FlipInput = Pick<Listing, "list_price" | "arv_estimate" | "repair_estimate">;
type RentalInput = Pick<Listing, "list_price" | "repair_estimate" | "rent_estimate_monthly">;

const usable = (n: number | null): n is number => n !== null && Number.isFinite(n) && n > 0;
/** Zero repairs is a legal value (a turnkey house). It is flagged elsewhere, not rejected. */
const usableOrZero = (n: number | null): n is number => n !== null && Number.isFinite(n) && n >= 0;

/** Returns null when an input is missing. A missing number must never look like a zero. */
export function calcFlip(l: FlipInput, a: Assumptions): FlipResult | null {
  if (!usable(l.list_price) || !usable(l.arv_estimate) || !usableOrZero(l.repair_estimate)) return null;
  const purchase = l.list_price;
  const repairs = l.repair_estimate;
  const buyClosing = purchase * pct(a.buyClosingPct);
  const repairBuffer = repairs * pct(a.repairBufferPct);
  const holding = purchase * pct(a.holdingPctPerMonth) * a.holdingMonths;
  const totalCost = purchase + buyClosing + repairs + repairBuffer + holding;
  const resaleValue = l.arv_estimate;
  const sellingCosts = resaleValue * pct(a.sellingCostPct);
  const netSale = resaleValue - sellingCosts;
  const profit = netSale - totalCost;
  const maxOffer70 = resaleValue * 0.7 - repairs;
  return {
    purchase, buyClosing, repairs, repairBuffer, holding, totalCost,
    resaleValue, sellingCosts, netSale, profit,
    roi: profit / totalCost,
    spread: resaleValue - purchase - repairs,
    maxOffer70,
    meets70Rule: purchase <= maxOffer70,
  };
}

/** Standard fixed-rate loan payment. A zero rate divides evenly. */
export function monthlyPayment(principal: number, annualRatePct: number, years: number): number {
  if (principal <= 0) return 0;
  const months = years * 12;
  const r = pct(annualRatePct) / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

export function calcRental(l: RentalInput, a: Assumptions): RentalResult | null {
  if (!usable(l.list_price) || !usable(l.rent_estimate_monthly) || !usableOrZero(l.repair_estimate)) return null;
  const price = l.list_price;
  const repairs = l.repair_estimate;
  const annualRent = l.rent_estimate_monthly * 12;
  const operatingExpenses = annualRent * pct(a.rentExpensePct);
  const noi = annualRent - operatingExpenses;
  const allInCost = price + repairs;
  const downPayment = price * pct(a.downPaymentPct);
  const loanAmount = price - downPayment;
  const annualDebtService = monthlyPayment(loanAmount, a.interestRatePct, a.loanYears) * 12;
  const annualCashFlow = noi - annualDebtService;
  const cashInvested = downPayment + price * pct(a.buyClosingPct) + repairs;
  return {
    annualRent, operatingExpenses, noi, allInCost,
    capRate: noi / allInCost,
    grossYield: annualRent / price,
    loanAmount, annualDebtService, annualCashFlow, cashInvested,
    cashOnCash: annualCashFlow / cashInvested,
  };
}

/** Same house, repairs cost X% more than the estimate (before the buffer). */
export function withRepairOverrun<T extends { repair_estimate: number | null }>(l: T, overrunPct: number): T {
  return { ...l, repair_estimate: l.repair_estimate === null ? null : l.repair_estimate * (1 + pct(overrunPct)) };
}
