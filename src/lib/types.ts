export type Strategy = "flip" | "rental";

/** A listing as stored. Any estimate can be missing, because real feeds have gaps. */
export interface Listing {
  id: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  property_type: string;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  year_built: number | null;
  lot_sqft: number | null;
  list_price: number | null;
  arv_estimate: number | null;
  repair_estimate: number | null;
  rent_estimate_monthly: number | null;
  days_listed: number;
  status: string;
  source: string;
}

/** Every percentage is stored as a whole number: 7 means 7%. */
export interface Assumptions {
  buyClosingPct: number;
  sellingCostPct: number;
  repairBufferPct: number;
  holdingMonths: number;
  holdingPctPerMonth: number;
  rentExpensePct: number;
  downPaymentPct: number;
  interestRatePct: number;
  loanYears: number;
}
