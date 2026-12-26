"use client";

import { useSyncExternalStore } from "react";
import { CURRENCIES, DEFAULT_CURRENCY, FALLBACK_RATES, convertMonthly, formatMoney, isCurrency, type CurrencyCode } from "@/lib/currency";
import { cn } from "@/lib/utils";

/* ---------- one shared store for every price on the page ---------- */

type State = { code: CurrencyCode; rates: Record<CurrencyCode, number>; chosen: boolean };
const KEY = "bssp-currency";
let state: State = { code: DEFAULT_CURRENCY, rates: FALLBACK_RATES, chosen: false };
const SERVER: State = state;
const listeners = new Set<() => void>();
let started = false;

const emit = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

/** First use: the visitor's saved choice wins; otherwise the country from /api/currency. INR if both fail. */
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  try {
    const saved = localStorage.getItem(KEY);
    if (isCurrency(saved)) emit({ code: saved, chosen: true });
  } catch {
    /* storage blocked */
  }
  fetch("/api/currency", { cache: "no-store" })
    .then((r) => r.json())
    .then((d: { currency?: string; rates?: Record<CurrencyCode, number> }) => {
      emit({
        rates: d.rates ?? state.rates,
        ...(!state.chosen && isCurrency(d.currency) ? { code: d.currency } : {}),
      });
    })
    .catch(() => {
      /* detection failed → stay on INR (or the saved choice) */
    });
}

function subscribe(l: () => void) {
  listeners.add(l);
  start();
  return () => listeners.delete(l);
}

export function setCurrency(code: CurrencyCode) {
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* ignore */
  }
  emit({ code, chosen: true });
}

/** Current currency + a converter for monthly INR amounts. Server render = INR. */
export function useCurrency() {
  const s = useSyncExternalStore(subscribe, () => state, () => SERVER);
  return {
    code: s.code,
    /** Monthly INR → monthly amount in the visitor's currency (friendly-rounded). */
    monthly: (inr: number) => convertMonthly(inr, s.code, s.rates),
    format: (amount: number) => formatMoney(amount, s.code),
    symbol: CURRENCIES[s.code].symbol,
  };
}

/** "₹24,999" (INR, as typed in the admin) → the same price in the visitor's currency. Non-numeric prices pass through. */
export function LocalPrice({ price }: { price: string }) {
  const { monthly, format } = useCurrency();
  const m = price.trim().match(/^[^\d]*([\d,]+)$/);
  if (!m) return <>{price}</>;
  return <>{format(monthly(Number(m[1].replace(/,/g, ""))))}</>;
}

/** Manual currency picker; the choice is remembered on this device. */
export function CurrencySelect({ className }: { className?: string }) {
  const { code } = useCurrency();
  return (
    <label className={cn("inline-flex items-center gap-2 text-sm text-muted", className)}>
      <span>Currency</span>
      <select
        value={code}
        onChange={(e) => isCurrency(e.target.value) && setCurrency(e.target.value)}
        className="rounded-full border border-line bg-white py-1.5 pl-3 pr-8 text-sm font-semibold text-ink shadow-[var(--shadow-card)] outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        aria-label="Show prices in"
      >
        {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => (
          <option key={c} value={c}>{CURRENCIES[c].label}</option>
        ))}
      </select>
    </label>
  );
}
