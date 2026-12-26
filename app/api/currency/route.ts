import { cacheLife } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { CURRENCIES, FALLBACK_RATES, currencyForCountry, type CurrencyCode } from "@/lib/currency";

/** Daily exchange rates (units per 1 INR), cached for a few hours; falls back to fixed rates. */
async function getRates(): Promise<{ rates: Record<CurrencyCode, number>; source: "live" | "fallback" }> {
  "use cache";
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/INR", { signal: AbortSignal.timeout(4000) });
    const json = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (json.result !== "success" || !json.rates) throw new Error("bad rates response");
    const rates = { ...FALLBACK_RATES };
    for (const code of Object.keys(CURRENCIES) as CurrencyCode[]) {
      const r = json.rates[code];
      if (typeof r === "number" && r > 0) rates[code] = r;
    }
    cacheLife("hours");
    return { rates, source: "live" };
  } catch (err) {
    console.error("[currency] rates fallback:", err);
    cacheLife("minutes");
    return { rates: FALLBACK_RATES, source: "fallback" };
  }
}

/** Country from the CDN/host headers; otherwise a lookup of the visitor's public IP. */
async function countryOf(req: NextRequest): Promise<string | null> {
  const h = req.headers;
  const header =
    h.get("cf-ipcountry") ?? h.get("x-vercel-ip-country") ?? h.get("cloudfront-viewer-country") ?? h.get("x-country-code") ?? h.get("x-geo-country");
  if (header && /^[A-Za-z]{2}$/.test(header) && header.toUpperCase() !== "XX") return header.toUpperCase();

  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "";
  const isPublic = ip && !/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd|fe80)/i.test(ip);
  if (!isPublic) return null;
  try {
    const res = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/country/`, { signal: AbortSignal.timeout(1500), headers: { "user-agent": "currency-lookup" } });
    const text = (await res.text()).trim();
    return /^[A-Z]{2}$/.test(text) ? text : null;
  } catch {
    return null;
  }
}

/** GET /api/currency → { country, currency, rates }. Per visitor, so never cached by the CDN. */
export async function GET(req: NextRequest) {
  const [country, { rates, source }] = await Promise.all([countryOf(req), getRates()]);
  return NextResponse.json(
    { country, currency: currencyForCountry(country), rates, source },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
