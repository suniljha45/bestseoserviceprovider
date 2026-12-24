"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Radar, TrendingUp } from "lucide-react";
import type { StatItem, StatsSection } from "@/lib/content/types";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { SectionShell } from "./shared";

const DURATION = 1500;
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "1,500+" → parts for counting; non-numeric values are shown as-is. */
function parse(value: string) {
  const m = value.trim().match(/^([^\d]*)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const [, prefix, num, suffix] = m;
  const clean = num.replace(/,/g, "");
  return { prefix, target: Number(clean), decimals: clean.includes(".") ? clean.split(".")[1].length : 0, grouped: num.includes(","), suffix };
}

function formatCount(value: string, t: number) {
  const p = parse(value);
  if (!p || t >= 1) return value;
  const n = p.target * easeOutQuart(t);
  const s = p.grouped ? n.toLocaleString("en-IN", { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals }) : n.toFixed(p.decimals);
  return `${p.prefix}${s}${p.suffix}`;
}

/** Labels for each point: months ending at endMonth, or quarters ending at endMonth's quarter. */
function pointLabels(count: number, endMonth: string | undefined, quarterly: boolean) {
  const [y, m] = (endMonth ?? "").split("-").map(Number);
  const now = new Date();
  let year = y || now.getFullYear();
  let month = (m || now.getMonth() + 1) - 1; // 0-based
  const out: string[] = [];
  if (quarterly) {
    let q = Math.floor(month / 3);
    for (let i = 0; i < count; i++) {
      out.unshift(`Q${q + 1} ${year}`);
      if (--q < 0) { q = 3; year--; }
    }
  } else {
    for (let i = 0; i < count; i++) {
      out.unshift(`${MONTHS[month]} ${year}`);
      if (--month < 0) { month = 11; year--; }
    }
  }
  return out;
}

const W = 260;
const H = 64;
const PAD = 6;

function geometry(points: number[]) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const xy = points.map((v, i) => ({
    x: points.length === 1 ? W / 2 : (i / (points.length - 1)) * W,
    y: PAD + (1 - (v - min) / span) * (H - PAD * 2),
  }));
  const line = xy.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  return { xy, line, area: `${line} L${W} ${H} L0 ${H} Z` };
}

function Sparkline({ item, points, labels, drawn, label }: { item: StatItem; points: number[]; labels: string[]; drawn: boolean; label: string }) {
  const gid = useId().replace(/:/g, "");
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const g = useMemo(() => geometry(points), [points]);
  const unit = item.unit ? ` ${item.unit}` : "";
  const fmt = (v: number) => `${v.toLocaleString("en-IN")}${unit}`;

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const r = box.current!.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (points.length - 1));
    setActive(Math.max(0, Math.min(points.length - 1, i)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = points.length - 1;
    const cur = active ?? last;
    const next = e.key === "ArrowLeft" ? cur - 1 : e.key === "ArrowRight" ? cur + 1 : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (next == null) return;
    e.preventDefault();
    const i = Math.max(0, Math.min(last, next));
    setActive(i);
    setSaid(`${labels[i]}: ${fmt(points[i])}`);
  };

  if (points.length < 2) return null;
  const end = g.xy.at(-1)!;
  const a = active != null ? g.xy[active] : null;

  return (
    <div
      ref={box}
      tabIndex={0}
      role="group"
      aria-label={`${label} trend, ${labels[0]} to ${labels.at(-1)}. Use the left and right arrow keys to read each point.`}
      onPointerMove={pick}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerLeave={() => setActive(null)}
      onBlur={() => setActive(null)}
      onKeyDown={onKey}
      className="stat-spark relative mt-5 h-16 cursor-crosshair touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-primary)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--color-primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={g.area} fill={`url(#${gid})`} className={cn("stat-area", drawn && "is-drawn")} />
        <path d={g.line} pathLength={1} fill="none" stroke="var(--color-primary)" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className={cn("stat-line", drawn && "is-drawn")} />
      </svg>
      {/* pulsing end dot */}
      <span
        className={cn("stat-end absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary", drawn && "is-drawn")}
        style={{ left: `${(end.x / W) * 100}%`, top: `${(end.y / H) * 100}%` }}
        aria-hidden="true"
      />
      {a && active != null && (
        <>
          <span className="pointer-events-none absolute inset-y-0 w-px bg-ink/25" style={{ left: `${(a.x / W) * 100}%` }} aria-hidden="true" />
          <span
            className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-dark shadow"
            style={{ left: `${(a.x / W) * 100}%`, top: `${(a.y / H) * 100}%` }}
            aria-hidden="true"
          />
          <span
            className="pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg bg-dark px-2.5 py-1.5 text-xs text-white shadow-lg"
            style={{ left: `clamp(0px, calc(${(a.x / W) * 100}% - 3.5rem), calc(100% - 7rem))` }}
            aria-hidden="true"
          >
            <span className="block text-white/60">{labels[active]}</span>
            <span className="font-semibold tabular-nums">{fmt(points[active])}</span>
          </span>
        </>
      )}
      <span className="sr-only" aria-live="polite">{said}</span>
    </div>
  );
}

export function StatsReport({ section }: { section: StatsSection }) {
  const d = section.data;
  const ref = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState(false);
  // null = static (show final values: no JS, reduced motion, before first view); number = count progress 0…1
  const [progress, setProgress] = useState<number | null>(null);
  const [drawn, setDrawn] = useState(true);
  const [seen, setSeen] = useState(false);
  const run = useRef(0);

  const animate = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    cancelAnimationFrame(run.current);
    // Lines: reset to undrawn, then let the stroke-dashoffset transition draw them on the next frame.
    setDrawn(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setDrawn(true)));
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / DURATION);
      setProgress(t);
      if (t < 1) run.current = requestAnimationFrame(tick);
    };
    run.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setSeen(true);
        animate();
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(run.current);
    };
  }, []);

  const switchTo = (next: boolean) => {
    if (next === all) return;
    setAll(next);
    if (seen) animate();
  };

  const labelA = d.periodLabel || "Last 12 months";
  const labelB = d.periodAllLabel || "All time";
  const titleParts = d.title.split(/(\*[^*]+\*)/g);

  return (
    <SectionShell style={section.style}>
      <div ref={ref}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            {d.eyebrow && (
              <p className="flex items-center gap-2.5 text-[0.78rem] font-semibold uppercase tracking-[0.16em] text-primary-dark">
                <span className="grid size-8 place-items-center rounded-full bg-secondary/20 text-secondary">
                  <Radar className="stat-spin size-[1.1rem]" aria-hidden="true" />
                </span>
                {d.eyebrow}
              </p>
            )}
            <h2 className="mt-4 text-[clamp(2rem,4.5vw,3.625rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink">
              {titleParts.map((p, i) =>
                p.length > 2 && p.startsWith("*") && p.endsWith("*") ? (
                  <span key={i} className="stat-highlight">{p.slice(1, -1)}</span>
                ) : (
                  p
                ),
              )}
            </h2>
            {d.subtitle && <p className="mt-4 max-w-2xl text-body">{d.subtitle}</p>}
          </div>

          <div className="flex flex-col items-start gap-3 lg:items-end">
            <div role="radiogroup" aria-label="Period" className="relative grid grid-cols-2 rounded-full border border-ink/10 bg-white p-1 shadow-sm">
              <span
                className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-primary-dark shadow transition-transform duration-300 ease-out"
                style={{ transform: all ? "translateX(100%)" : "none" }}
                aria-hidden="true"
              />
              {[labelA, labelB].map((l, i) => {
                const on = (i === 1) === all;
                return (
                  <button
                    key={l}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => switchTo(i === 1)}
                    onKeyDown={(e) => {
                      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
                        e.preventDefault();
                        switchTo(!all);
                        (e.currentTarget.parentElement?.querySelectorAll("button")[all ? 0 : 1] as HTMLElement | undefined)?.focus();
                      }
                    }}
                    tabIndex={on ? 0 : -1}
                    className={cn("relative z-10 min-h-10 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors duration-300", on ? "text-white" : "text-body hover:text-ink")}
                  >
                    {l}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-body">
              {d.updatedLabel && (
                <span className="inline-flex items-center gap-2">
                  <span className="footer-dot is-open size-2 rounded-full bg-success" aria-hidden="true" />
                  {d.updatedLabel}
                </span>
              )}
              {d.sample && <span className="rounded-full bg-secondary/15 px-2.5 py-0.5 text-xs font-semibold text-ink/70">Sample figures</span>}
            </div>
          </div>
        </div>

        <ul className="stat-row -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
          {d.items.map((item) => {
            const value = all ? item.valueAll || item.value : item.value;
            const points = (all ? item.seriesAll : item.series) ?? [];
            const labels = pointLabels(points.length, d.endMonth, all);
            const trend = all ? item.trendAll : item.trend;
            return (
              <li key={item.label} className="pcard flex w-[78%] shrink-0 snap-center flex-col rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-[var(--shadow-card)] sm:w-[46%] md:w-auto">
                <div className="flex items-center justify-between gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary-dark">
                    <Icon name={item.icon || "trending-up"} className="size-5" />
                  </span>
                  {trend && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
                      <TrendingUp className="size-3.5" aria-hidden="true" />
                      {trend}
                    </span>
                  )}
                </div>
                <p className="mt-5 text-sm font-medium text-body">{item.label}</p>
                <p className="mt-1 font-mono text-[2.1rem] font-medium leading-none tracking-tight text-ink tabular-nums" aria-live="off">
                  {progress == null ? value : formatCount(value, progress)}
                </p>
                <Sparkline key={`${all}`} item={item} points={points} labels={labels} drawn={drawn} label={item.label} />
              </li>
            );
          })}
        </ul>
      </div>
    </SectionShell>
  );
}
