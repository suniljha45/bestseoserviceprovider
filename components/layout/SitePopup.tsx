"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, ShieldCheck, X } from "lucide-react";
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

  const open = openOn === path;
  const tabAllowed = s.enabled && s.content !== "button" && popupAllowedOn(s, path);
  return (
    <>
      {open && <PopupDialog s={s} path={path} whatsappHref={whatsappHref} responseTime={responseTime} onClose={() => setOpenOn(null)} />}
      {/* Closed: a small "FREE ⌃ AUDIT" tab at the bottom brings the form back. */}
      {!open && tabAllowed && <PopupTab label={s.badge || "Free audit"} onOpen={() => setOpenOn(path)} />}
    </>
  );
}

/** "FREE ⌄ AUDIT": hangs just below the sticky header, under the Call / WhatsApp buttons (right edge of the page width). */
function PopupTab({ label, onOpen }: { label: string; onOpen: () => void }) {
  const [first, ...rest] = label.trim().split(/\s+/);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open: ${label}`}
      style={{ right: "max(1.25rem, calc((100vw - 1240px) / 2 + 1.25rem))" }}
      className="fixed top-[72px] z-30 flex items-center gap-1.5 rounded-b-xl border border-t-0 border-line bg-[linear-gradient(180deg,#e5e7eb,#f3f4f6)] px-5 pb-2 pt-1.5 text-[0.75rem] font-extrabold uppercase tracking-[0.12em] text-primary-dark shadow-[0_8px_18px_-10px_rgb(16_24_40/0.45)] transition-[padding] hover:pt-2.5"
    >
      {first}
      <ChevronDown className="size-4" aria-hidden="true" />
      {rest.join(" ")}
    </button>
  );
}

/** Compact booking-style dialog: badge, short title, then the form. Closing folds it into the tab. */
function PopupDialog({ s, path, whatsappHref, responseTime, onClose }: { s: SitePopupSettings; path: string; whatsappHref: string | null; responseTime: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  const form = s.content !== "button";
  return (
    <dialog
      ref={ref}
      aria-labelledby="site-popup-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="site-popup m-auto max-h-[calc(100dvh-1rem)] w-[min(420px,calc(100vw-1rem))] overflow-hidden rounded-xl bg-white p-0 text-ink shadow-[0_30px_80px_-20px_rgb(8_47_48/0.6)] backdrop:bg-[rgb(8_47_48/0.55)] backdrop:backdrop-blur-[2px]"
    >
      <div className="relative max-h-[calc(100dvh-1rem)] overflow-y-auto px-4 pb-4 pt-4 sm:px-5 sm:pb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {s.badge && (
              <p className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-[0.68rem] font-bold uppercase tracking-wider text-success">
                <ShieldCheck className="size-3" aria-hidden="true" /> {s.badge}
              </p>
            )}
            <h2 id="site-popup-title" className="text-[1.2rem] leading-snug [&_.accent]:text-primary-dark [&_.accent]:not-italic">
              <Accent text={s.title} />
            </h2>
          </div>
          <div className="flex shrink-0 items-center">
            {form && (
              <button
                type="button"
                onClick={() => ref.current?.close()}
                aria-label="Minimise"
                title="Minimise"
                className="grid size-8 place-items-center rounded-full text-muted outline-none transition-colors hover:bg-primary-soft hover:text-primary-dark focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ChevronDown className="size-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Close popup"
              className="grid size-8 place-items-center rounded-full text-ink outline-none transition-colors hover:bg-primary-soft hover:text-primary-dark focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
        <div className="mt-3.5">
          {form ? (
            <QuickLeadForm sourcePage={`${path} (popup)`} whatsappHref={whatsappHref} responseTime={responseTime} />
          ) : (
            s.cta && <CtaButton cta={s.cta} whatsappHref={whatsappHref} size="lg" arrow />
          )}
        </div>
      </div>
    </dialog>
  );
}
