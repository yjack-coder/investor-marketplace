export const usd = (n: number) => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
export const usdShort = (n: number) => (Math.abs(n) >= 1000 ? (n < 0 ? "−$" : "$") + Math.round(Math.abs(n) / 1000) + "k" : usd(n));
export const percent = (n: number, digits = 1) => (n < 0 ? "−" : "") + (Math.abs(n) * 100).toFixed(digits) + "%";
export const count = (n: number | null) => (n === null ? "not given" : n.toLocaleString("en-US"));
export const orMissing = (n: number | null) => (n === null ? "missing" : usd(n));
