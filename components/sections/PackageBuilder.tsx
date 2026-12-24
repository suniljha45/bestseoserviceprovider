"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CalendarDays, Check, Minus, Plus } from "lucide-react";
import type { PricingBuilder, PricingCompareGroup, PricingPlan } from "@/lib/content/types";
import { cn } from "@/lib/utils";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const amountOf = (price: string) => {
  const m = price.trim().match(/^[^\d]*([\d,]+)$/);
  return m ? Number(m[1].replace(/,/g, "")) : 0;
};
const DEFAULT_WEEKS = [4, 3, 5, 6];
const weeksLabel = (w: number) => `${w % 1 ? w.toFixed(1) : w} week${w === 1 ? "" : "s"}`;

/** Counts from the previous value to the new one over 450ms (no animation for reduced motion). */
function useCountTo(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = target;
      const t = setTimeout(() => setShown(target), 0);
      return () => clearTimeout(t);
    }
    let raf = 0;
    let t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const p = Math.min(1, (now - t0) / 450);
      const v = start + (target - start) * (1 - Math.pow(1 - p, 3));
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

function Cell({ v }: { v: string | undefined }) {
  const val = (v ?? "").trim().toLowerCase();
  if (val === "yes") return <Check className="mx-auto size-[1.1rem] text-primary-dark" aria-label="Included" />;
  if (val === "no" || !val) return <Minus className="mx-auto size-4 text-ink/25" aria-label="Not included" />;
  return <span className="text-[0.8rem] font-medium text-ink">{v}</span>;
}

export function PackageBuilder({
  plans,
  compare,
  builder: b,
  yearly,
  free,
}: {
  plans: PricingPlan[];
  compare: PricingCompareGroup[];
  builder: PricingBuilder;
  yearly: boolean;
  free: number;
}) {
  const uid = useId();
  const [plan, setPlan] = useState(Math.max(0, plans.findIndex((p) => p.highlighted)));
  const [qty, setQty] = useState<number[]>(() => b.addons.map(() => 0));
  const [today, setToday] = useState<Date | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setToday(new Date()), 0);
    // Phones: open the package row centred on the highlighted plan.
    const row = rowRef.current;
    const card = row?.querySelector<HTMLElement>("[data-highlighted='true']");
    if (row && card && row.scrollWidth > row.clientWidth) row.scrollLeft = card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2;
    return () => clearTimeout(t);
  }, []);

  const p = plans[plan];
  const factor = yearly && free > 0 ? (12 - free) / 12 : 1;

  const quote = useMemo(() => {
    const planMonthly = amountOf(p.price) * factor;
    let monthly = planMonthly;
    let once = 0;
    let addWeeks = 0;
    let rushPct = 0;
    let savePct = 0;
    const lines: { key: string; label: string; value: string; note?: string }[] = [
      { key: "plan", label: `${p.name} plan`, value: `${inr(planMonthly)}/mo`, note: yearly && free > 0 ? "billed yearly" : undefined },
    ];
    b.addons.forEach((a, i) => {
      const n = qty[i] ?? 0;
      if (!n) return;
      const included = (a.includedIn ?? []).some((x) => x.trim().toLowerCase() === p.name.toLowerCase());
      const freeUnits = included ? (a.includedMode === "one" ? 1 : n) : 0;
      const paid = Math.max(0, n - freeUnits);
      const label = `${a.name}${n > 1 ? ` × ${n}` : ""}`;
      if (a.billing === "percent") {
        rushPct += a.price;
        savePct += a.weeks ?? 0;
        lines.push({ key: `a${i}`, label, value: `+${a.price}%`, note: `${a.weeks ?? 0}% less time` });
        return;
      }
      addWeeks += (a.weeks ?? 0) * n;
      const cost = a.price * paid;
      if (a.billing === "month") monthly += cost;
      else once += cost;
      lines.push({
        key: `a${i}`,
        label,
        value: cost === 0 ? "Included" : a.billing === "month" ? `${inr(cost)}/mo` : inr(cost),
        note: freeUnits && paid ? `${freeUnits} included` : undefined,
      });
    });
    const base = p.setupWeeks ?? DEFAULT_WEEKS[plan] ?? 4;
    const weeks = Math.max(1, Math.round((base + addWeeks) * (1 - savePct / 100) * 2) / 2);
    const first = (monthly + once) * (1 + rushPct / 100);
    return { lines, monthly, once, first, weeks };
  }, [p, plan, factor, yearly, free, b.addons, qty]);

  const total = useCountTo(quote.first);
  const launch = useMemo(() => {
    if (!today) return null;
    const monday = new Date(today);
    monday.setDate(today.getDate() + (((8 - today.getDay()) % 7) || 7)); // next Monday
    const end = new Date(monday);
    end.setDate(monday.getDate() + Math.round(quote.weeks * 7));
    const fmt = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    return { start: fmt(monday), end: fmt(end) };
  }, [today, quote.weeks]);

  const phases = (b.phases?.length ? b.phases : [{ label: "Audit", percent: 25 }, { label: "Strategy", percent: 20 }, { label: "Build", percent: 40 }, { label: "Launch", percent: 15 }]).filter((x) => x.percent > 0);
  const phaseSum = phases.reduce((s, x) => s + x.percent, 0) || 1;
  const split = (b.split?.length ? b.split : [{ label: "On booking", percent: 40 }, { label: "At strategy sign-off", percent: 40 }, { label: "At launch", percent: 20 }]).filter((x) => x.percent > 0);
  const rows = compare.flatMap((g) => g.rows);
  const title = (b.title || "Pick a plan, then *build it out.*").split(/(\*[^*]+\*)/g);

  const setUnits = (i: number, n: number) => setQty((q) => q.map((v, j) => (j === i ? n : v)));

  const radio = (i: number, className: string, children: React.ReactNode) => (
    <label className={className} data-highlighted={plans[i].highlighted ? "true" : undefined}>
      <input type="radio" name={`${uid}-plan`} className="sr-only" checked={plan === i} onChange={() => setPlan(i)} />
      {children}
    </label>
  );

  return (
    <div className="mt-16 md:mt-20">
      <div className="mx-auto max-w-3xl text-center">
        <h3 className="text-[clamp(2rem,4.6vw,4rem)] font-extrabold leading-[1.04] tracking-[-0.03em] text-ink">
          {title.map((t, i) =>
            t.length > 2 && t.startsWith("*") && t.endsWith("*") ? (
              <em key={i} className="font-serif font-normal italic tracking-normal text-accent">{t.slice(1, -1)}</em>
            ) : (
              t
            ),
          )}
        </h3>
        {b.subtitle && <p className="mt-4 text-body">{b.subtitle}</p>}
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          {/* Desktop/tablet: comparison table, column headers are the plan radios */}
          <fieldset className="hidden min-w-0 overflow-hidden rounded-[28px] border border-line bg-white shadow-[var(--shadow-card)] md:block">
            <legend className="sr-only">Choose a plan</legend>
            <table className="w-full table-fixed border-collapse text-sm">
              <thead>
                <tr>
                  <th className="w-[34%] p-4 text-left align-bottom text-xs font-semibold uppercase tracking-[0.14em] text-muted">Plan</th>
                  {plans.map((pl, i) => (
                    <th key={pl.name} className={cn("border-t-4 p-0 align-bottom transition-colors", plan === i ? "border-accent bg-accent/[0.07]" : "border-transparent")}>
                      {radio(
                        i,
                        "relative flex cursor-pointer flex-col items-center gap-1 px-2 pb-4 pt-5 text-center has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-4 has-[:focus-visible]:outline-primary",
                        <>
                          {pl.badge && <span className="absolute top-1.5 rounded-full bg-accent px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-wide text-white">{pl.badge}</span>}
                          <span className={cn("mt-2 grid size-5 place-items-center rounded-full border-2", plan === i ? "border-accent" : "border-ink/25")} aria-hidden="true">
                            {plan === i && <span className="size-2.5 rounded-full bg-accent" />}
                          </span>
                          <span className="text-[0.95rem] font-bold text-ink">{pl.name}</span>
                          <span className="font-serif text-lg text-ink">{inr(amountOf(pl.price) * factor)}<span className="font-sans text-xs text-muted">/mo</span></span>
                          <span className="text-xs text-muted">{weeksLabel(pl.setupWeeks ?? DEFAULT_WEEKS[i] ?? 4)}</span>
                        </>,
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.feature} className="border-t border-line">
                    <th scope="row" className="p-3.5 pl-4 text-left font-medium text-body">{r.feature}</th>
                    {plans.map((pl, i) => (
                      <td key={pl.name} className={cn("p-3 text-center transition-colors", plan === i && "bg-accent/[0.07]")}>
                        <Cell v={r.values[i]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </fieldset>

          {/* Phones: scroll-snap row of package cards */}
          <fieldset className="min-w-0 md:hidden">
            <legend className="sr-only">Choose a plan</legend>
            <div ref={rowRef} className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {plans.map((pl, i) =>
                radio(
                  i,
                  cn(
                    "relative w-[80%] shrink-0 cursor-pointer snap-center rounded-3xl border bg-white p-5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                    plan === i ? "border-accent border-t-4 bg-[color-mix(in_srgb,var(--color-accent)_6%,white)]" : "border-line",
                  ),
                  <>
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-base font-bold text-ink">{pl.name}</span>
                      {pl.badge && <span className="rounded-full bg-accent px-2 py-0.5 text-[0.62rem] font-bold uppercase text-white">{pl.badge}</span>}
                    </span>
                    <span className="mt-1 block font-serif text-2xl text-ink">{inr(amountOf(pl.price) * factor)}<span className="font-sans text-xs text-muted">/mo · {weeksLabel(pl.setupWeeks ?? DEFAULT_WEEKS[i] ?? 4)}</span></span>
                    <ul className="mt-3 space-y-1.5 text-[0.82rem] text-body">
                      {rows.filter((r) => (r.values[i] ?? "").toLowerCase() !== "no" && r.values[i]).map((r) => (
                        <li key={r.feature} className="flex gap-2">
                          <Check className="mt-0.5 size-3.5 shrink-0 text-primary-dark" aria-hidden="true" />
                          {r.feature}
                          {r.values[i].toLowerCase() !== "yes" && <span className="text-muted">({r.values[i]})</span>}
                        </li>
                      ))}
                    </ul>
                  </>,
                ),
              )}
            </div>
          </fieldset>

          {/* Add-ons */}
          {b.addons.length > 0 && (
            <div className="mt-10">
              <h4 className="text-lg font-bold text-ink">{b.addonsTitle || "Add-ons"}</h4>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {b.addons.map((a, i) => {
                  const n = qty[i] ?? 0;
                  const max = Math.max(1, a.max ?? 1);
                  const included = (a.includedIn ?? []).some((x) => x.trim().toLowerCase() === p.name.toLowerCase());
                  const price =
                    a.billing === "percent" ? `+${a.price}% · ${a.weeks ?? 0}% less time` : `${inr(a.price)}${a.billing === "month" ? "/mo" : ""}${max > 1 ? " each" : ""}`;
                  return (
                    <li key={a.name} className={cn("pcard flex flex-col rounded-2xl border bg-white p-4 transition-colors", n ? "border-primary/60 shadow-[0_10px_24px_-16px_var(--color-primary)]" : "border-line")}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-ink">{a.name}</p>
                        {included && <span className="shrink-0 rounded-full bg-success/10 px-2 py-0.5 text-[0.68rem] font-semibold text-success">{a.includedMode === "one" ? "1 free" : "Included"} in {p.name}</span>}
                      </div>
                      {a.description && <p className="mt-1 text-[0.82rem] leading-relaxed text-muted">{a.description}</p>}
                      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                        <span className="text-sm font-semibold text-ink">
                          {price}
                          {a.billing !== "percent" && (a.weeks ?? 0) > 0 && <span className="block text-xs font-normal text-muted">+{weeksLabel(a.weeks!)}{max > 1 ? " each" : ""}</span>}
                        </span>
                        {max === 1 ? (
                          <button
                            type="button"
                            aria-pressed={n > 0}
                            aria-label={`${n ? "Remove" : "Add"} ${a.name}`}
                            onClick={() => setUnits(i, n ? 0 : 1)}
                            className={cn("grid size-10 shrink-0 place-items-center rounded-full border transition-colors", n ? "border-primary bg-primary text-white" : "border-ink/15 text-ink hover:border-primary")}
                          >
                            {n ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
                          </button>
                        ) : (
                          <div className="flex items-center gap-1 rounded-full border border-ink/15 p-1" role="group" aria-label={`${a.name} quantity`}>
                            <button type="button" aria-label={`One less ${a.name}`} disabled={n === 0} onClick={() => setUnits(i, n - 1)} className="grid size-8 place-items-center rounded-full text-ink hover:bg-surface disabled:opacity-30">
                              <Minus className="size-4" aria-hidden="true" />
                            </button>
                            <span className="w-5 text-center text-sm font-semibold tabular-nums" aria-live="polite">{n}</span>
                            <button type="button" aria-label={`One more ${a.name}`} disabled={n >= max} onClick={() => setUnits(i, n + 1)} className="grid size-8 place-items-center rounded-full text-ink hover:bg-surface disabled:opacity-30">
                              <Plus className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Phones: total + weeks stay in view while building */}
          <div className="sticky bottom-3 z-20 mt-6 flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-paper/95 px-4 py-3 shadow-[0_14px_30px_-14px_rgba(17,24,39,0.35)] backdrop-blur lg:hidden">
            <div>
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-muted">First invoice</p>
              <p className="font-serif text-2xl leading-none text-ink tabular-nums">{inr(total)}</p>
            </div>
            <p className="text-right text-sm font-semibold text-ink">{weeksLabel(quote.weeks)}<span className="block text-xs font-normal text-muted">to launch</span></p>
          </div>
        </div>

        {/* Quote panel */}
        <aside className="rounded-[28px] border border-ink/10 bg-paper p-6 shadow-[0_24px_50px_-34px_rgba(17,24,39,0.5)] lg:sticky lg:top-24" aria-label="Your quote">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Your package</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {quote.lines.map((l) => (
              <li key={l.key} className="quote-line flex items-start justify-between gap-3">
                <span className="text-body">
                  {l.label}
                  {l.note && <span className="block text-xs text-muted">{l.note}</span>}
                </span>
                <span className="shrink-0 font-semibold text-ink tabular-nums">{l.value}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1 border-t border-ink/10 pt-4 text-sm">
            <p className="flex justify-between text-body"><span>Monthly</span><span className="font-semibold text-ink tabular-nums">{inr(quote.monthly)}/mo</span></p>
            {quote.once > 0 && <p className="flex justify-between text-body"><span>One-time</span><span className="font-semibold text-ink tabular-nums">{inr(quote.once)}</span></p>}
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted">First invoice</p>
          <p className="font-serif text-[2.75rem] leading-none text-ink tabular-nums" aria-live="polite">{inr(total)}</p>

          {/* Timeline */}
          <div className="mt-6">
            <p className="flex items-center justify-between text-sm">
              <span className="font-semibold text-ink">Timeline</span>
              <span className="text-body">{weeksLabel(quote.weeks)}</span>
            </p>
            <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
              {phases.map((ph, i) => (
                <span
                  key={ph.label}
                  className="h-full transition-[width] duration-500"
                  style={{ width: `${(ph.percent / phaseSum) * 100}%`, background: ["var(--color-primary-dark)", "var(--color-primary)", "var(--color-secondary)", "var(--color-accent)"][i % 4] }}
                />
              ))}
            </div>
            <ul className="mt-2 grid gap-x-2 gap-y-1 text-[0.72rem] text-muted" style={{ gridTemplateColumns: `repeat(${phases.length}, minmax(0,1fr))` }}>
              {phases.map((ph) => (
                <li key={ph.label}>
                  <span className="block font-semibold text-ink">{ph.label}</span>
                  {weeksLabel(Math.round(((quote.weeks * ph.percent) / phaseSum) * 2) / 2)}
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-5 flex gap-2.5 rounded-xl bg-white p-3 text-sm text-body">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-primary-dark" aria-hidden="true" />
            <span>
              Start <strong className="text-ink">{launch?.start ?? "next Monday"}</strong>, live by{" "}
              <strong className="text-ink">{launch?.end ?? `${weeksLabel(quote.weeks)} later`}</strong>
            </span>
          </p>

          {/* Payment split */}
          <ul className="mt-5 space-y-1.5 text-sm">
            {split.map((s) => (
              <li key={s.label} className="flex justify-between gap-3">
                <span className="text-body"><span className="font-semibold text-ink">{s.percent}%</span> {s.label}</span>
                <span className="font-medium text-ink tabular-nums">{inr((quote.first * s.percent) / 100)}</span>
              </li>
            ))}
          </ul>

          <Link
            href={`${b.ctaUrl || "/free-consultation"}`}
            className="btn-fx mt-6 flex min-h-12 items-center justify-center rounded-xl bg-accent px-5 text-base font-semibold text-white hover:bg-accent-hover"
          >
            {b.ctaLabel || "Book a 30 minute call"}
          </Link>
          {b.note && <p className="mt-3 text-center text-xs text-muted">{b.note}</p>}
        </aside>
      </div>
    </div>
  );
}

