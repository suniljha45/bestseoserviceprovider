"use client";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { subscribeNewsletter } from "@/app/actions/inquiry";
import type { NewsletterSection } from "@/lib/content/types";
import { cn, fillText } from "@/lib/utils";
import { SectionShell } from "./shared";

/* ---------- email typo help ---------- */

const PROVIDERS = [
  "gmail.com", "yahoo.com", "yahoo.in", "yahoo.co.in", "outlook.com", "hotmail.com", "live.com",
  "icloud.com", "rediffmail.com", "protonmail.com", "proton.me", "aol.com", "zoho.com", "msn.com",
];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function editDistance(a: string, b: string) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/** "sam@gmial.com" → "sam@gmail.com"; null when the domain looks fine or isn't close to a common provider. */
function suggestEmail(value: string): string | null {
  const at = value.lastIndexOf("@");
  if (at < 1) return null;
  const domain = value.slice(at + 1).toLowerCase().trim();
  if (domain.length < 4 || PROVIDERS.includes(domain)) return null;
  let best: { d: string; dist: number } | null = null;
  for (const p of PROVIDERS) {
    const dist = editDistance(domain, p);
    if (dist <= 2 && (!best || dist < best.dist)) best = { d: p, dist };
  }
  return best ? `${value.slice(0, at)}@${best.d}` : null;
}

const listTopics = (xs: string[]) =>
  xs.length === 0 ? "all our topics" : xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

/* ---------- envelope illustration ---------- */

function Envelope() {
  return (
    <svg viewBox="0 0 360 300" className="nl-env h-auto w-full max-w-[340px]" aria-hidden="true">
      <defs>
        <clipPath id="nl-clip">
          <rect x="0" y="0" width="360" height="276" />
        </clipPath>
      </defs>
      {/* back of the envelope */}
      <rect x="40" y="122" width="280" height="158" rx="16" fill="color-mix(in srgb, var(--color-primary) 22%, white)" stroke="var(--color-ink)" strokeWidth="2.5" />
      {/* open flap, behind the card */}
      <path className="nl-flap-back" d="M44 122 L180 38 L316 122 Z" fill="color-mix(in srgb, var(--color-primary) 30%, white)" stroke="var(--color-ink)" strokeWidth="2.5" strokeLinejoin="round" />
      {/* SEO report card sticking out */}
      <g clipPath="url(#nl-clip)">
        <g className="nl-card">
          <rect x="80" y="58" width="200" height="150" rx="12" fill="#fff" stroke="var(--color-ink)" strokeWidth="2.5" />
          <rect x="98" y="76" width="74" height="9" rx="4.5" fill="var(--color-ink)" />
          <rect x="98" y="93" width="112" height="6" rx="3" fill="color-mix(in srgb, var(--color-ink) 25%, white)" />
          <rect x="104" y="150" width="20" height="30" rx="4" fill="color-mix(in srgb, var(--color-primary) 45%, white)" />
          <rect x="134" y="138" width="20" height="42" rx="4" fill="color-mix(in srgb, var(--color-primary) 70%, white)" />
          <rect x="164" y="124" width="20" height="56" rx="4" fill="var(--color-primary)" />
          <rect x="194" y="110" width="20" height="70" rx="4" fill="var(--color-accent)" />
          <polyline points="104,138 144,126 174,112 204,96 250,82" fill="none" stroke="var(--color-ink)" strokeWidth="2.5" strokeDasharray="6 6" strokeLinecap="round" />
          <circle cx="250" cy="82" r="6" fill="var(--color-accent)" stroke="var(--color-ink)" strokeWidth="2" />
        </g>
      </g>
      {/* front pocket */}
      <path d="M40 138 L180 216 L320 138 V264 a16 16 0 0 1 -16 16 H56 a16 16 0 0 1 -16 -16 Z" fill="color-mix(in srgb, var(--color-primary) 14%, white)" stroke="var(--color-ink)" strokeWidth="2.5" strokeLinejoin="round" />
      {/* flap that folds shut */}
      <path className="nl-flap-front" d="M44 122 L180 212 L316 122 Z" fill="color-mix(in srgb, var(--color-primary) 30%, white)" stroke="var(--color-ink)" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- section ---------- */

export function NewsletterBlock({ section }: { section: NewsletterSection }) {
  const d = section.data;
  const pathname = usePathname();
  const ids = useId();
  const [picked, setPicked] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [done, setDone] = useState<{ email: string; topics: string[] } | null>(null);
  const [pending, startTransition] = useTransition();
  const startedAt = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);
  const suggestion = email.includes("@") ? suggestEmail(email.trim()) : null;

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  useEffect(() => {
    if (!done) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => resetRef.current?.focus({ preventScroll: true }), reduce ? 0 : 2100);
    return () => clearTimeout(t);
  }, [done]);

  const fail = (msg: string) => {
    setError(msg);
    setShake(false);
    requestAnimationFrame(() => setShake(true)); // restart the shake even if it just ran
    inputRef.current?.focus();
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = email.trim();
    if (!value) return fail("Add your email first — it should look like name@company.com.");
    if (!EMAIL_RE.test(value)) return fail("That address isn't complete. Use the format name@company.com.");
    setError(null);
    const trap = String(new FormData(e.currentTarget).get("hp_extra_info") ?? "");
    startTransition(async () => {
      const res = await subscribeNewsletter({ email: value, interests: picked, sourcePage: pathname, trap, startedAt: startedAt.current });
      if (res.ok) setDone({ email: value, topics: picked });
      else fail(res.message);
    });
  };

  const avatars = (d.avatars ?? []).filter(Boolean).slice(0, 5);
  const titleParts = d.title.split(/(\*[^*]+\*)/g);

  return (
    <SectionShell style={section.style}>
      <div data-newsletter-section className={cn("nl relative overflow-hidden rounded-[36px] border border-ink/10 bg-white shadow-[0_30px_70px_-40px_rgba(17,24,39,0.45)]", done && "is-sent")}>
        {/* butter-yellow circle peeking in */}
        <div className="pointer-events-none absolute -right-16 -top-16 size-44 rounded-full bg-secondary md:-right-12 md:-top-20 md:size-56" aria-hidden="true" />

        <div className="relative grid items-center gap-8 p-6 sm:p-10 md:grid-cols-[0.9fr_1.1fr] md:gap-12 lg:p-14">
          {/* Left: envelope + stamp */}
          <div className="relative mx-auto grid w-full max-w-[340px] place-items-center md:max-w-none">
            <div className="nl-float w-full">
              <Envelope />
            </div>
            <div className="nl-stamp pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
              <span className="grid size-40 place-items-center rounded-full border-[3px] border-dashed border-accent bg-white/90 p-4 text-center text-2xl font-extrabold uppercase leading-tight tracking-wide text-accent shadow-[0_0_0_8px_white] sm:size-44">
                {d.stamp || "You're in"}
              </span>
            </div>
          </div>

          {/* Right: copy + form / confirmation */}
          <div className="min-w-0">
            {d.badge && (
              <p className="inline-flex items-center gap-2 rounded-full bg-primary px-3.5 py-1.5 text-[0.78rem] font-semibold text-white">
                <span className="size-1.5 rounded-full bg-white" aria-hidden="true" />
                {d.badge}
              </p>
            )}
            <h2 id={`${ids}-t`} className="mt-4 text-[clamp(2rem,4.2vw,3.375rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink">
              {titleParts.map((p, i) =>
                p.length > 2 && p.startsWith("*") && p.endsWith("*") ? (
                  <em key={i} className="font-serif font-normal italic tracking-normal text-accent">{p.slice(1, -1)}</em>
                ) : (
                  p
                ),
              )}
            </h2>

            {done ? (
              <div className="nl-done mt-5" role="status">
                <p className="text-[1rem] leading-relaxed text-body">
                  {fillText(d.success, { email: done.email, interests: listTopics(done.topics) }, "We'll send {interests} to {email}.")}
                </p>
                <button
                  ref={resetRef}
                  type="button"
                  onClick={() => {
                    setDone(null);
                    setEmail("");
                    setTimeout(() => inputRef.current?.focus(), 0);
                  }}
                  className="btn-fx mt-5 inline-flex min-h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-semibold text-ink hover:border-ink/35"
                >
                  {d.resetLabel || "Use a different email"}
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} noValidate aria-labelledby={`${ids}-t`}>
                {d.text && <p className="mt-4 max-w-xl text-[0.98rem] leading-relaxed text-body">{d.text}</p>}

                {d.interests.length > 0 && (
                  <fieldset className="mt-6">
                    <legend className="mb-2.5 text-sm font-semibold text-ink">What should we send you?</legend>
                    <div className="nl-chips -mx-6 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                      {d.interests.map((t) => {
                        const on = picked.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            aria-pressed={on}
                            onClick={() => setPicked((p) => (on ? p.filter((x) => x !== t) : [...p, t]))}
                            className={cn(
                              "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-200",
                              on ? "border-primary bg-primary text-white" : "border-primary/35 bg-primary/5 text-primary-dark hover:border-primary",
                            )}
                          >
                            <Plus className={cn("size-4 transition-transform duration-300", on && "rotate-45")} aria-hidden="true" />
                            {t}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                )}

                <label htmlFor={`${ids}-e`} className="sr-only">Email address</label>
                <div
                  onAnimationEnd={() => setShake(false)}
                  className={cn(
                    "mt-6 flex items-center gap-1.5 rounded-full border bg-white p-1.5 pl-5 shadow-sm transition-shadow focus-within:ring-4",
                    error ? "border-accent focus-within:ring-accent/25" : "border-ink/15 focus-within:border-primary focus-within:ring-primary/25",
                    shake && "nl-shake",
                  )}
                >
                  <input
                    ref={inputRef}
                    id={`${ids}-e`}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={d.placeholder || "you@company.com"}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={`${ids}-help`}
                    className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted"
                  />
                  <input type="text" name="hp_extra_info" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
                  <button
                    type="submit"
                    disabled={pending}
                    className="btn-fx min-h-11 shrink-0 rounded-full bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-70 sm:px-6 sm:text-base"
                  >
                    {pending ? "Sending…" : d.button}
                  </button>
                </div>
                <div id={`${ids}-help`} aria-live="polite" className="min-h-7 pt-2 pl-5 text-sm">
                  {error ? (
                    <p className="text-accent">{error}</p>
                  ) : suggestion ? (
                    <button type="button" onClick={() => setEmail(suggestion)} className="text-primary-dark underline decoration-primary/40 underline-offset-4 hover:decoration-primary">
                      Did you mean <strong className="font-semibold">{suggestion}</strong>?
                    </button>
                  ) : null}
                </div>
              </form>
            )}

            {d.proof && (
              <div className="mt-4 flex items-center gap-3">
                {avatars.length > 0 && (
                  <div className="flex -space-x-2.5" aria-hidden="true">
                    {avatars.map((a, i) => (
                      <span
                        key={i}
                        className={cn(
                          "grid size-9 place-items-center rounded-full border-2 border-white text-[0.7rem] font-bold uppercase text-white",
                          ["bg-primary", "bg-accent", "bg-secondary", "bg-dark", "bg-primary-dark"][i % 5],
                        )}
                      >
                        {a.slice(0, 2)}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-sm font-medium text-body">{d.proof}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </SectionShell>
  );
}
