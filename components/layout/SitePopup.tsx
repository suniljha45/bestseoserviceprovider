"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Bot, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import type { SitePopupSettings } from "@/lib/content/types";
import { Accent } from "@/components/ui/Accent";
import { CtaButton } from "@/components/ui/CtaButton";
import { QuickLeadForm } from "@/components/forms/QuickLeadForm";

const DAY = 24 * 60 * 60 * 1000;
const WINDOW: Record<SitePopupSettings["frequency"], number> = { session: 0, day: DAY, week: 7 * DAY, always: -1 };

/** "/blog/*" matches /blog and everything below it; otherwise an exact match (trailing slash ignored). */
export function pathMatches(path: string, pattern: string) {
  const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
  const p = clean(path);
  if (pattern.endsWith("/*")) {
    const base = clean(pattern.slice(0, -2)) || "/";
    return base === "/" || p === base || p.startsWith(base + "/");
  }
  return p === clean(pattern);
}

export function popupAllowedOn(s: SitePopupSettings, path: string) {
  if ((s.excludePaths ?? []).some((x) => pathMatches(path, x))) return false;
  if (s.showOn === "home") return path === "/";
  if (s.showOn === "paths") return (s.paths ?? []).some((x) => pathMatches(path, x));
  return true;
}

/** A content change re-shows the popup to people who dismissed the previous one. */
function storageKey(s: SitePopupSettings) {
  let h = 0;
  for (const c of `${s.title}|${s.text}|${s.content}`) h = (h * 31 + c.charCodeAt(0)) | 0;
  return `rv-popup-${(h >>> 0).toString(36)}`;
}

function recentlySeen(s: SitePopupSettings) {
  const win = WINDOW[s.frequency] ?? DAY;
  if (win < 0) return false;
  try {
    const key = storageKey(s);
    if (win === 0) return sessionStorage.getItem(key) === "1";
    const at = Number(localStorage.getItem(key));
    return Number.isFinite(at) && at > 0 && Date.now() - at < win;
  } catch {
    return false; // storage blocked: show it, but only once per page view
  }
}

function markSeen(s: SitePopupSettings) {
  try {
    const key = storageKey(s);
    if (s.frequency === "session") sessionStorage.setItem(key, "1");
    else localStorage.setItem(key, String(Date.now()));
  } catch {
    /* ignore */
  }
}

/** Centred site popup configured in Admin → Popup. Add ?popup=preview to any URL to see it immediately. */
export function SitePopup({ settings, whatsappHref, responseTime }: { settings: SitePopupSettings; whatsappHref: string | null; responseTime: string }) {
  if (!settings) return null;
  // usePathname/useSearchParams are request data → keep them behind Suspense.
  return (
    <Suspense fallback={null}>
      <PopupController settings={settings} whatsappHref={whatsappHref} responseTime={responseTime} />
    </Suspense>
  );
}

function PopupController({ settings: s, whatsappHref, responseTime }: { settings: SitePopupSettings; whatsappHref: string | null; responseTime: string }) {
  const path = usePathname();
  const preview = useSearchParams().get("popup") === "preview";
  // Remember which page it opened on, so following a link inside it closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);

  const show = useCallback(() => {
    setOpenOn(path);
    if (!preview) markSeen(s);
  }, [s, preview, path]);

  useEffect(() => {
    if (preview) {
      const t = window.setTimeout(() => setOpenOn(path), 300);
      return () => window.clearTimeout(t);
    }
    if (!s.enabled || !popupAllowedOn(s, path) || recentlySeen(s)) return;
    // Automated browsers (tests, crawlers) never get the marketing popup.
    if (navigator.webdriver) return;
    let done = false;
    const fire = () => {
      if (done || recentlySeen(s)) return;
      done = true;
      show();
    };
    const timer = window.setTimeout(fire, Math.max(0, s.delaySeconds) * 1000);
    const onLeave = (e: MouseEvent) => {
      if (e.clientY <= 0 && !e.relatedTarget) fire();
    };
    if (s.exitIntent && window.matchMedia("(pointer: fine)").matches) document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      done = true;
      window.clearTimeout(timer);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [s, path, preview, show]);

  if (openOn !== path) return null;
  return <PopupDialog s={s} path={path} whatsappHref={whatsappHref} responseTime={responseTime} onClose={() => setOpenOn(null)} />;
}

const POINT_ICONS = [Search, Bot, Sparkles];

function PopupDialog({ s, path, whatsappHref, responseTime, onClose }: { s: SitePopupSettings; path: string; whatsappHref: string | null; responseTime: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  const form = s.content !== "button";
  const points = (s.points ?? []).filter(Boolean).slice(0, 4);
  return (
    <dialog
      ref={ref}
      aria-labelledby="site-popup-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="site-popup m-auto max-h-[calc(100dvh-1rem)] w-[min(560px,calc(100vw-1rem))] overflow-hidden rounded-2xl bg-white p-0 text-ink shadow-[0_30px_80px_-20px_rgb(8_47_48/0.6)] backdrop:bg-[rgb(8_47_48/0.6)] backdrop:backdrop-blur-[3px]"
    >
      <div className="relative max-h-[calc(100dvh-1rem)] overflow-y-auto p-4 sm:p-6">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary to-accent" />
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label="Close popup"
          className="absolute right-2.5 top-2.5 grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-primary-soft hover:text-primary-dark"
        >
          <X className="size-5" />
        </button>
        {s.badge && (
          <p className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-success">
            <ShieldCheck className="size-3.5" aria-hidden="true" /> {s.badge}
          </p>
        )}
        <h2 id="site-popup-title" className="pr-8 text-[1.25rem] leading-tight sm:text-[1.6rem] [&_.accent]:text-accent [&_.accent]:not-italic">
          <Accent text={s.title} />
        </h2>
        {points.length > 0 && (
          <ul className="mt-3 grid gap-1.5">
            {points.map((p, i) => {
              const Icon = POINT_ICONS[i % POINT_ICONS.length];
              const [head, ...rest] = p.split(/\s[–-]\s/);
              return (
                <li key={p} className="flex items-start gap-2 text-[0.88rem] text-body">
                  <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    {rest.length ? <><strong className="text-ink">{head}</strong> – {rest.join(" – ")}</> : p}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {s.text && <p className="mt-2.5 text-[0.88rem] leading-snug text-muted">{s.text}</p>}
        <div className="mt-4">
          {form ? (
            <QuickLeadForm sourcePage={`${path} (popup)`} whatsappHref={whatsappHref} submitLabel={s.submitLabel} responseTime={responseTime} />
          ) : (
            s.cta && <CtaButton cta={s.cta} whatsappHref={whatsappHref} size="lg" arrow />
          )}
        </div>
      </div>
    </dialog>
  );
}
