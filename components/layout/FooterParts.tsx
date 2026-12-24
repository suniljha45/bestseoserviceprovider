"use client";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp, Plus } from "lucide-react";
import { subscribeNewsletter } from "@/app/actions/inquiry";
import type { FooterNewsletter, FooterVisit } from "@/lib/content/types";
import { cn, fillText } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Opening hours (India time)                                          */
/* ------------------------------------------------------------------ */

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const OPEN_DAYS: Record<string, number[]> = { "mon-sat": [1, 2, 3, 4, 5, 6], "mon-fri": [1, 2, 3, 4, 5], all: [0, 1, 2, 3, 4, 5, 6] };

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const fmtTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return new Date(2000, 0, 1, h || 0, m || 0).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
};

/** Current weekday (0 = Sunday) and minutes past midnight in India. */
function nowInIndia() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return { day: SHORT.indexOf(parts.weekday), min: Number(parts.hour) * 60 + Number(parts.minute) };
}

function openStatus(v: FooterVisit): { open: boolean; text: string } {
  const days = OPEN_DAYS[v.days] ?? OPEN_DAYS["mon-sat"];
  const { day, min } = nowInIndia();
  if (days.includes(day) && min >= toMin(v.from) && min < toMin(v.to)) return { open: true, text: `Open now, until ${fmtTime(v.to)}` };
  if (days.includes(day) && min < toMin(v.from)) return { open: false, text: `Closed now, opens today at ${fmtTime(v.from)}` };
  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7;
    if (days.includes(d)) return { open: false, text: `Closed now, opens ${i === 1 ? "tomorrow" : DAY_NAMES[d]} at ${fmtTime(v.from)}` };
  }
  return { open: false, text: "Closed now" };
}

/** Groups consecutive days with the same hours: "Mon – Sat 9:30 am – 6:30 pm", "Sunday Closed". */
function hourGroups(v: FooterVisit) {
  const open = OPEN_DAYS[v.days] ?? OPEN_DAYS["mon-sat"];
  const order = [1, 2, 3, 4, 5, 6, 0];
  const groups: { days: number[]; open: boolean }[] = [];
  for (const d of order) {
    const isOpen = open.includes(d);
    const last = groups.at(-1);
    if (last && last.open === isOpen) last.days.push(d);
    else groups.push({ days: [d], open: isOpen });
  }
  return groups.map((g) => ({
    days: g.days,
    label: g.days.length === 1 ? DAY_NAMES[g.days[0]] : `${SHORT[g.days[0]]} – ${SHORT[g.days.at(-1)!]}`,
    hours: g.open ? `${fmtTime(v.from)} – ${fmtTime(v.to)}` : "Closed",
  }));
}

/** Live open/closed pill + grouped hours with today in bold. Worked out in the browser, so a cached page is never stale. */
export function OpeningHours({ visit }: { visit: FooterVisit }) {
  const [state, setState] = useState<{ open: boolean; text: string; day: number } | null>(null);
  useEffect(() => {
    const tick = () => setState({ ...openStatus(visit), day: nowInIndia().day });
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [visit]);

  return (
    <>
      <p
        className={cn(
          "mt-4 inline-flex min-h-8 items-center gap-2 rounded-full border px-3 py-1 text-[0.8rem] font-medium transition-opacity duration-300",
          state ? "opacity-100" : "opacity-0",
          state?.open ? "border-success/25 bg-success/10 text-success" : "border-ink/10 bg-white text-body",
        )}
        aria-live="polite"
      >
        <span className={cn("footer-dot size-2 rounded-full", state?.open ? "is-open bg-success" : "bg-muted/60")} aria-hidden="true" />
        {state?.text ?? "Checking hours…"}
      </p>
      <dl className="mt-4 space-y-1.5 text-[0.9rem]">
        {hourGroups(visit).map((g) => {
          const today = state != null && g.days.includes(state.day);
          return (
            <div key={g.label} className={cn("flex justify-between gap-4", today ? "font-semibold text-ink" : "text-body")}>
              <dt>
                {g.label}
                {today && <span className="sr-only"> (today)</span>}
              </dt>
              <dd className="tabular-nums">{g.hours}</dd>
            </div>
          );
        })}
      </dl>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Newsletter card                                                     */
/* ------------------------------------------------------------------ */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function NewsletterCard({ data }: { data: FooterNewsletter }) {
  const pathname = usePathname();
  const ids = useId();
  const [picked, setPicked] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ email: string; interests: string[] } | null>(null);
  const [pending, startTransition] = useTransition();
  const startedAt = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  useEffect(() => {
    if (done) resetRef.current?.focus();
  }, [done]);

  const toggle = (i: string) => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = email.trim();
    if (!value) return setError("Pop your email in first, so we know where to send it.");
    if (!EMAIL_RE.test(value)) return setError("That email looks incomplete. Mind checking for a typo?");
    setError(null);
    const trap = String(new FormData(e.currentTarget).get("hp_extra_info") ?? "");
    startTransition(async () => {
      const res = await subscribeNewsletter({ email: value, interests: picked, sourcePage: pathname, trap, startedAt: startedAt.current });
      if (res.ok) setDone({ email: value, interests: picked });
      else setError(res.message);
    });
  };

  const listInterests = (xs: string[]) =>
    xs.length === 0 ? "all our topics" : xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

  return (
    <div className="relative overflow-hidden rounded-[28px] bg-dark p-6 text-white shadow-[0_30px_60px_-30px_rgba(17,24,39,0.55)] sm:p-8">
      <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-primary/25 blur-3xl" aria-hidden="true" />
      <h2 id={`${ids}-t`} className="relative text-xl font-bold text-white sm:text-2xl">{data.title}</h2>

      {done ? (
        <div className="relative mt-6 flex flex-col items-start gap-4" role="status">
          <svg viewBox="0 0 64 64" className="footer-tick size-16" aria-hidden="true">
            <circle cx="32" cy="32" r="30" className="footer-tick-circle" />
            <path d="M19 33.5 28 42 45 24" className="footer-tick-mark" />
          </svg>
          <p className="text-[0.95rem] leading-relaxed text-white/85">
            {fillText(data.success, { email: done.email, interests: listInterests(done.interests) }, "You're on the list. We'll send {interests} to {email}.")}
          </p>
          <button
            ref={resetRef}
            type="button"
            onClick={() => {
              setDone(null);
              setEmail("");
              setTimeout(() => inputRef.current?.focus(), 0);
            }}
            className="text-sm font-semibold text-white underline decoration-accent decoration-2 underline-offset-4 hover:text-accent-hover"
          >
            {data.resetLabel || "Use a different email"}
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate aria-labelledby={`${ids}-t`} className="relative">
          {data.text && <p className="mt-2 text-[0.92rem] leading-relaxed text-white/70">{data.text}</p>}
          {data.interests.length > 0 && (
            <fieldset className="mt-5">
              <legend className="sr-only">Topics you&apos;re interested in</legend>
              <div className="flex flex-wrap gap-2">
                {data.interests.map((i) => {
                  const on = picked.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(i)}
                      className={cn(
                        "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-200",
                        on ? "border-accent bg-accent text-white" : "border-white/20 bg-white/5 text-white/85 hover:border-white/45",
                      )}
                    >
                      <Plus className={cn("size-4 transition-transform duration-300", on && "rotate-45")} aria-hidden="true" />
                      {i}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <label htmlFor={`${ids}-e`} className="sr-only">Email address</label>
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
              placeholder={data.placeholder}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${ids}-err` : undefined}
              className={cn(
                "min-h-12 flex-1 rounded-xl border bg-white px-4 text-base text-ink outline-none transition-shadow placeholder:text-muted focus:ring-4",
                error ? "border-accent focus:ring-accent/30" : "border-transparent focus:ring-primary/35",
              )}
            />
            {/* Honeypot: hidden from people, filled by bots. */}
            <input type="text" name="hp_extra_info" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
            <button
              type="submit"
              disabled={pending}
              className="btn-fx min-h-12 shrink-0 rounded-xl bg-accent px-6 text-base font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-70"
            >
              {pending ? "Signing up…" : data.button}
            </button>
          </div>
          <p id={`${ids}-err`} className={cn("min-h-6 pt-2 text-sm", error ? "text-accent-hover" : "text-transparent")} aria-live="polite">
            {error ?? " "}
          </p>
        </form>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Big wordmark                                                        */
/* ------------------------------------------------------------------ */

/** "BEST*SEO*" → letters, starred ones in the accent colour. Letters rise in with a 70ms stagger. */
export function Wordmark({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const letters: { ch: string; accent: boolean }[] = [];
  text.split(/(\*[^*]+\*)/g).forEach((part) => {
    const accent = part.length > 2 && part.startsWith("*") && part.endsWith("*");
    for (const ch of accent ? part.slice(1, -1) : part) letters.push({ ch, accent });
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const n = Math.max(letters.length, 1);
  return (
    <div ref={ref} className={cn("footer-wordmark relative select-none", inView && "is-in")} aria-hidden="true">
      <p className="flex justify-center whitespace-nowrap font-extrabold uppercase leading-[0.8] tracking-[-0.06em] text-ink" style={{ fontSize: `min(19vw, ${(132 / n).toFixed(2)}vw)` }}>
        {letters.map((l, i) => (
          <span key={i} className="footer-letter-mask">
            <span className={cn("footer-letter", l.accent && "text-accent")} style={{ transitionDelay: `${i * 70}ms` }}>
              {l.ch === " " ? " " : l.ch}
            </span>
          </span>
        ))}
      </p>
      {/* Dashed ranking line rising through the letters. */}
      <svg className="footer-trend pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1000 200" preserveAspectRatio="none">
        <polyline points="0,170 180,150 330,160 470,115 610,125 760,70 1000,30" fill="none" vectorEffect="non-scaling-stroke" style={{ transitionDelay: `${n * 70}ms` }} />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Back to top                                                         */
/* ------------------------------------------------------------------ */

export function BackToTop({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      }}
      className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-ink/15 bg-white pl-4 pr-1.5 text-sm font-semibold text-ink transition-colors hover:border-ink/30"
    >
      {label}
      <span className="grid size-8 place-items-center rounded-full bg-ink text-white transition-transform duration-300 group-hover:-translate-y-0.5">
        <ArrowUp className="size-4" aria-hidden="true" />
      </span>
    </button>
  );
}
