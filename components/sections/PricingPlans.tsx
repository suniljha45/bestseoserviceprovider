"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import type { Heading, PricingBuilder, PricingCompareGroup, PricingPlan } from "@/lib/content/types";
import { PackageBuilder } from "./PackageBuilder";
import { CtaButton } from "@/components/ui/CtaButton";
import { SectionHeading } from "./shared";
import { cn } from "@/lib/utils";

const inr = (n: number) => n.toLocaleString("en-IN");

/** "₹24,999" → { currency: "₹", amount: 24999 }; null when the price isn't a plain number ("Custom"). */
function parsePrice(price: string) {
  const m = price.trim().match(/^([^\d]*)([\d,]+)$/);
  return m ? { currency: m[1], amount: Number(m[2].replace(/,/g, "")) } : null;
}

/**
 * Pricing cards with a Monthly / Yearly toggle (yearly = pay 12 − N months), odometer prices,
 * and the "Pick a plan, then build it out" package builder underneath. On phones the cards are
 * a scroll-snap row that opens centred on the highlighted plan.
 */
export function PricingPlans({
  heading,
  plans,
  yearlyMonthsFree = 0,
  compare = [],
  builder,
  whatsappHref,
}: {
  heading: Heading;
  plans: PricingPlan[];
  yearlyMonthsFree?: number;
  compare?: PricingCompareGroup[];
  builder?: PricingBuilder;
  whatsappHref: string | null;
}) {
  const [yearly, setYearly] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const free = yearlyMonthsFree > 0 && yearlyMonthsFree < 12 ? yearlyMonthsFree : 0;

  // Phones: start the card row centred on the highlighted plan (without scrolling the page).
  useEffect(() => {
    const row = rowRef.current;
    if (!row || row.scrollWidth <= row.clientWidth) return;
    const card = row.querySelector<HTMLElement>("[data-highlighted='true']");
    if (card) row.scrollLeft = card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2;
  }, []);

  return (
    <>
      <SectionHeading heading={heading} className="mb-8 md:mb-10" />

      {free > 0 && (
        <div className="mb-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-3" data-reveal>
          <div role="group" aria-label="Billing period" className="price-toggle relative grid grid-cols-2 rounded-full border border-line bg-white p-1 shadow-[var(--shadow-card)]">
            <span aria-hidden="true" className={cn("price-toggle-knob absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-primary-dark shadow-[0_8px_18px_-8px_var(--color-primary-dark)]", yearly && "translate-x-full")} />
            {(["Monthly", "Yearly"] as const).map((label) => {
              const on = (label === "Yearly") === yearly;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setYearly(label === "Yearly")}
                  className={cn("relative z-10 rounded-full px-6 py-2 text-sm font-semibold transition-colors duration-300", on ? "text-white" : "text-ink hover:text-primary-dark")}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <span className="flex items-center gap-1.5 text-sm font-semibold text-accent">
            <svg aria-hidden="true" viewBox="0 0 60 30" className="h-6 w-12 -scale-x-100 text-accent" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 22c10-14 28-19 46-10" />
              <path d="M41 5.5l8.5 6.3-9.6 4" />
            </svg>
            {free === 1 ? "One month" : `${["", "", "Two", "Three", "Four", "Five", "Six"][free] ?? free} months`} free on yearly
          </span>
        </div>
      )}

      <div
        ref={rowRef}
        data-stagger
        className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-5 pt-4 [scrollbar-width:none] md:mx-0 md:grid md:snap-none md:grid-cols-2 md:gap-5 md:overflow-visible md:px-0 xl:grid-cols-4 [&::-webkit-scrollbar]:hidden"
      >
        {plans.map((p) => (
          <PlanCard key={p.name} plan={p} yearly={yearly && free > 0} free={free} whatsappHref={whatsappHref} />
        ))}
      </div>

      {builder && builder.addons.length > 0 && <PackageBuilder plans={plans} compare={compare} builder={builder} yearly={yearly} free={free} />}
    </>
  );
}

function PlanCard({ plan: p, yearly, free, whatsappHref }: { plan: PricingPlan; yearly: boolean; free: number; whatsappHref: string | null }) {
  const parsed = parsePrice(p.price);
  const monthly = parsed?.amount ?? 0;
  const perMonth = parsed ? (yearly ? Math.round((monthly * (12 - free)) / 12) : monthly) : 0;
  const priceText = parsed ? `${parsed.currency}${inr(perMonth)}` : p.price;
  const dark = Boolean(p.highlighted);
  const note = !parsed || free === 0
    ? "Billed monthly · cancel anytime"
    : yearly
      ? `${parsed.currency}${inr(monthly * (12 - free))} billed yearly, you save ${parsed.currency}${inr(monthly * free)}`
      : `Billed monthly · or save ${parsed.currency}${inr(monthly * free)} yearly`;

  return (
    <article
      data-highlighted={dark}
      className={cn(
        "pcard relative flex w-[84%] max-w-[340px] shrink-0 snap-center flex-col rounded-[var(--radius-card)] border p-5 md:w-auto md:p-6 md:max-w-none",
        dark
          ? "border-primary-dark bg-primary-dark bg-[radial-gradient(120%_70%_at_100%_0%,color-mix(in_srgb,var(--color-primary)_45%,transparent),transparent_60%)] text-white/85 shadow-[0_30px_60px_-25px_var(--color-primary-dark)] xl:-translate-y-1.5"
          : "border-line bg-white shadow-[var(--shadow-card)]",
      )}
    >
      {p.badge && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[linear-gradient(135deg,var(--color-accent),var(--color-accent-hover))] px-3.5 py-1 text-xs font-semibold uppercase tracking-wide text-white shadow-[0_8px_18px_-8px_var(--color-accent)]">{p.badge}</span>
      )}
      <h3 className={cn("truncate text-lg", dark && "text-white")}>{p.name}</h3>
      <p className={cn("mt-0.5 line-clamp-1 text-[0.82rem] leading-snug", dark ? "text-white/70" : "text-muted")}>{p.description}</p>

      <div className="mt-3.5">
        <span className={cn("block text-xs font-medium uppercase tracking-wide", dark ? "text-white/60" : "text-muted")}>Starts at</span>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
          <span className="sr-only" aria-live="polite">{`${p.name}: ${priceText}${p.period ?? ""}`}</span>
          <Odometer text={priceText} className={cn("font-serif text-[clamp(2.4rem,8vw,3rem)] leading-none tracking-tight xl:text-[2.75rem]", dark ? "text-white" : "text-ink")} />
          {p.period && <span aria-hidden="true" className={cn("text-sm", dark ? "text-white/60" : "text-muted")}>{p.period}</span>}
        </p>
        <p className={cn("mt-1.5 min-h-[2.5em] text-[0.74rem] leading-snug", dark ? "text-secondary" : "text-primary-dark")}>{note}</p>
      </div>

      <ul className={cn("mt-3 flex-1 space-y-1.5 border-t pt-3.5", dark ? "border-white/15" : "border-line")}>
        {p.features.map((f) => (
          <li key={f} className="flex gap-2 text-[0.86rem] leading-snug">
            <span className={cn("grid size-[18px] shrink-0 place-items-center rounded-full", dark ? "bg-white/15 text-secondary" : "bg-primary-soft text-primary-dark")}>
              <Check className="size-3" aria-hidden="true" />
            </span>
            <span className={dark ? "text-white/90" : undefined}>{f}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex items-center gap-2">
        <CtaButton cta={{ ...p.cta, variant: dark ? "primary" : p.cta.variant ?? "outline" }} whatsappHref={whatsappHref} size="sm" className="flex-1" />
        {p.secondaryCta && (
          <CtaButton cta={{ ...p.secondaryCta, variant: "ghost" }} whatsappHref={whatsappHref} size="sm" className={cn("shrink-0 !px-2.5", dark && "!text-white hover:!text-secondary")} />
        )}
      </div>
    </article>
  );
}

/** Each digit is a 0–9 column that rolls to its value; other characters (₹ , .) are static. */
function Odometer({ text, className }: { text: string; className?: string }) {
  const chars = text.split("");
  return (
    <span aria-hidden="true" className={cn("odometer inline-flex", className)}>
      {chars.map((c, i) => {
        // Key from the right so a column keeps its identity when the number of digits changes.
        const key = chars.length - i;
        if (!/\d/.test(c)) return <span key={`s${key}${c}`}>{c}</span>;
        const d = Number(c);
        return (
          <span key={`d${key}`} className="odometer-digit">
            <span className="odometer-strip" style={{ transform: `translateY(${-d * 10}%)` }}>
              {Array.from({ length: 10 }, (_, n) => <span key={n}>{n}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}
