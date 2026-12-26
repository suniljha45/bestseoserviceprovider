/**
 * Prices are entered in INR in the admin. Visitors see them in their local currency:
 * country (from IP) → currency, converted with daily exchange rates and rounded to
 * customer-friendly amounts (…9 endings). INR is the default and is never converted.
 */

export const CURRENCIES = {
  INR: { symbol: "₹", locale: "en-IN", label: "India (₹ INR)" },
  USD: { symbol: "$", locale: "en-US", label: "United States ($ USD)" },
  GBP: { symbol: "£", locale: "en-GB", label: "United Kingdom (£ GBP)" },
  EUR: { symbol: "€", locale: "en-IE", label: "Europe (€ EUR)" },
  AUD: { symbol: "A$", locale: "en-AU", label: "Australia (A$ AUD)" },
  CAD: { symbol: "C$", locale: "en-CA", label: "Canada (C$ CAD)" },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;
export const DEFAULT_CURRENCY: CurrencyCode = "INR";
export const isCurrency = (c: unknown): c is CurrencyCode => typeof c === "string" && c in CURRENCIES;

/** Units of each currency per 1 INR. Used only when the live rates can't be loaded. */
export const FALLBACK_RATES: Record<CurrencyCode, number> = { INR: 1, USD: 0.0118, GBP: 0.0093, EUR: 0.0108, AUD: 0.018, CAD: 0.0162 };

const EURO_COUNTRIES = new Set([
  "AT", "BE", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES",
  "AD", "MC", "SM", "VA", "ME", "XK",
]);

/** ISO country → currency. Unknown country → INR (the default); other known foreign countries → USD. */
export function currencyForCountry(country: string | null | undefined): CurrencyCode {
  const c = (country ?? "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(c) || c === "XX" || c === "T1") return DEFAULT_CURRENCY;
  if (c === "IN") return "INR";
  if (c === "GB" || c === "UK") return "GBP";
  if (c === "AU") return "AUD";
  if (c === "CA") return "CAD";
  if (c === "US") return "USD";
  if (EURO_COUNTRIES.has(c)) return "EUR";
  return "USD";
}

/** Rounds to a friendly price ending in 9: 47.6 → 49, 168 → 169, 1,763 → 1,799. */
export function friendlyRound(v: number) {
  if (v <= 0) return 0;
  const step = v < 1000 ? 10 : 50;
  return Math.ceil((v + 1) / step) * step - 1;
}

/** Converts a monthly INR amount into the visitor's currency (INR stays exact). */
export function convertMonthly(inr: number, code: CurrencyCode, rates: Partial<Record<CurrencyCode, number>>) {
  if (code === "INR") return inr;
  const rate = rates[code] ?? FALLBACK_RATES[code];
  return friendlyRound(inr * rate);
}

export function formatMoney(amount: number, code: CurrencyCode) {
  const c = CURRENCIES[code];
  return `${c.symbol}${Math.round(amount).toLocaleString(c.locale)}`;
}
