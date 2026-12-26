"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Phone } from "lucide-react";
import type { WebsiteSettings } from "@/lib/content/types";
import { formatPhone, telHref, whatsappLink } from "@/lib/utils";
import { BrandIcon } from "@/components/ui/BrandIcon";

type WA = WebsiteSettings["whatsapp"];

/**
 * Always-visible contact buttons (WhatsApp is the main CTA, phone second).
 *  - Phones: a fixed bottom bar with "Call" and "WhatsApp" side by side.
 *  - Desktop: a large WhatsApp pill with the number, and a round call button above it.
 * Respects the "show floating button" setting and per-page WhatsApp overrides.
 */
export function WhatsAppFloat({ whatsapp, phone }: { whatsapp: WA; phone: string }) {
  // usePathname() is request data → behind Suspense; the fallback uses the default number/message.
  return (
    <Suspense fallback={<FloatButtons whatsapp={whatsapp} phone={phone} />}>
      <FloatWithPath whatsapp={whatsapp} phone={phone} />
    </Suspense>
  );
}

function FloatWithPath({ whatsapp, phone }: { whatsapp: WA; phone: string }) {
  return <FloatButtons whatsapp={whatsapp} phone={phone} path={usePathname()} />;
}

function FloatButtons({ whatsapp, phone, path }: { whatsapp: WA; phone: string; path?: string }) {
  if (!whatsapp.showFloatingButton) return null;
  const wa = whatsappLink(whatsapp, { path });
  const number = whatsapp.number ? formatPhone(`+${whatsapp.number.replace(/\D/g, "")}`) : formatPhone(phone);
  if (!wa && !phone) return null;
  return (
    <>
      {/* Phones: bottom bar (the body gets matching bottom padding in globals.css) */}
      <div className="contact-bar fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-line bg-white/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(16_24_40/0.25)] backdrop-blur md:hidden">
        {phone && (
          <a href={telHref(phone)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-primary-dark/25 bg-white text-[0.95rem] font-semibold text-primary-dark active:scale-[0.98]">
            <Phone className="size-5" aria-hidden="true" /> Call now
          </a>
        )}
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className={`flex min-h-12 items-center justify-center gap-2 rounded-xl bg-whatsapp text-[0.95rem] font-semibold text-white active:scale-[0.98] ${phone ? "" : "col-span-2"}`}>
            <BrandIcon platform="whatsapp" className="size-6" /> WhatsApp
          </a>
        )}
      </div>

      {/* Desktop: call button + WhatsApp pill with the number */}
      <div className="fixed bottom-6 right-6 z-40 hidden flex-col items-end gap-3 md:flex">
        {phone && (
          <a
            href={telHref(phone)}
            aria-label={`Call us on ${formatPhone(phone)}`}
            title={`Call ${formatPhone(phone)}`}
            className="grid size-14 place-items-center rounded-full bg-primary-dark text-white shadow-[0_10px_30px_-8px_rgb(16_24_40/0.45)] ring-4 ring-white/80 transition-transform duration-200 hover:scale-105"
          >
            <Phone className="size-6" aria-hidden="true" />
          </a>
        )}
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Chat with us on WhatsApp, ${number}`}
            className="group relative flex items-center gap-3 rounded-full bg-whatsapp py-2.5 pl-3 pr-5 text-white shadow-[0_10px_30px_-8px_rgb(37_211_102/0.7)] ring-4 ring-white/80 transition-transform duration-200 hover:scale-[1.03]"
          >
            <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-whatsapp/30 motion-reduce:hidden" />
            <BrandIcon platform="whatsapp" className="size-8" />
            <span className="text-left leading-tight">
              <span className="block text-[0.95rem] font-bold">WhatsApp us</span>
              <span className="block text-[0.8rem] font-medium text-white/90 tabular-nums">{number}</span>
            </span>
          </a>
        )}
      </div>
    </>
  );
}
