"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Globe, Loader2, Mail, MessageSquareText, Phone, Send, ShieldCheck, User, Zap } from "lucide-react";
import { submitInquiry, type InquiryState } from "@/app/actions/inquiry";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { cn } from "@/lib/utils";

const initial: InquiryState = { status: "idle" };
const PHONE_RE = /^[+\d][\d\s()-]{6,24}$/;

/**
 * Short lead form for the popup: first name + phone required, the rest optional.
 * Submitting saves the lead (Admin → Inquiries) and opens WhatsApp with the details filled in,
 * so the visitor lands in a chat with us straight away.
 */
export function QuickLeadForm({
  sourcePage,
  whatsappHref,
  submitLabel,
  responseTime,
  idPrefix = "q",
}: {
  sourcePage: string;
  whatsappHref: string | null;
  submitLabel?: string;
  responseTime: string;
  /** Prefix for element ids, so two forms can share a page (e.g. the popup and a sidebar). */
  idPrefix?: string;
}) {
  const [state, action, pending] = useActionState(submitInquiry, initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const startedRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (startedRef.current) startedRef.current.value = String(Date.now());
  }, []);

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center py-6 text-center" role="status">
        <CheckCircle2 className="size-12 text-success" aria-hidden="true" />
        <p className="mt-3 text-lg font-semibold text-ink">Thank you — we&apos;ve got your details.</p>
        <p className="mt-1 text-sm text-muted">{responseTime}. Reference: {state.id}</p>
        {whatsappHref && (
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-whatsapp px-5 py-3 font-semibold text-white">
            <BrandIcon platform="whatsapp" className="size-5" /> Open WhatsApp
          </a>
        )}
      </div>
    );
  }

  const serverErr = (f: string) => (state.status === "error" ? state.fieldErrors?.[f]?.[0] : undefined);
  const err = (f: string) => errors[f] ?? serverErr(f);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const phone = String(fd.get("phone") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim();
    const next: Record<string, string> = {};
    if (name.length < 2) next.name = "Please enter your name";
    if (!PHONE_RE.test(phone)) next.phone = "Please enter a valid phone number";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) next.email = "Please check your email";
    setErrors(next);
    if (Object.keys(next).length) return;

    // Open WhatsApp in the same click (popup blockers allow it), with the details pre-filled.
    if (whatsappHref) {
      const website = String(fd.get("website") ?? "").trim();
      const message = String(fd.get("message") ?? "").trim();
      const text = [
        `Hi, I'd like a free SEO audit.`,
        `Name: ${name}`,
        `Phone: ${phone}`,
        email && `Email: ${email}`,
        website && `Website: ${website}`,
        message && `Challenges: ${message}`,
      ]
        .filter(Boolean)
        .join("\n");
      const url = new URL(whatsappHref);
      url.searchParams.set("text", text);
      window.open(url.toString(), "_blank", "noopener");
    }
    startTransition(() => action(fd));
  };

  const input = "w-full min-w-0 rounded-lg border border-line bg-white py-2 pl-8 pr-2.5 text-base sm:text-[0.95rem] text-ink outline-none transition-shadow placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/20";
  const field = (name: string, label: string, Icon: typeof User, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={`${idPrefix}-${name}`} className="mb-1 block text-[0.8rem] font-semibold text-ink">{label}</label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          id={`${idPrefix}-${name}`}
          name={name}
          className={cn(input, err(name) && "border-red-400")}
          aria-invalid={!!err(name)}
          aria-describedby={err(name) ? `${idPrefix}-e-${name}` : undefined}
          defaultValue={state.status === "error" ? state.values?.[name] : undefined}
          {...props}
        />
      </div>
      {err(name) && <p id={`${idPrefix}-e-${name}`} className="mt-1 text-xs text-red-600">{err(name)}</p>}
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3">
      <input type="hidden" name="sourcePage" value={sourcePage} />
      <input type="hidden" name="variant" value="quick" />
      <input ref={startedRef} type="hidden" name="form_started_at" defaultValue="" />
      <div style={{ display: "none" }} aria-hidden="true">
        <input name="hp_extra_info" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <div className="grid grid-cols-2 gap-x-2.5 gap-y-2.5 sm:gap-x-3">
        {field("name", "First name *", User, { autoComplete: "given-name", placeholder: "Your first name", required: true })}
        {field("phone", "Phone *", Phone, { type: "tel", autoComplete: "tel", placeholder: "98765 43210", required: true })}
        {field("email", "Email", Mail, { type: "email", autoComplete: "email", placeholder: "Optional" })}
        {field("website", "Website", Globe, { inputMode: "url", placeholder: "Optional" })}
      </div>
      <div>
        <label htmlFor={`${idPrefix}-message`} className="mb-1 block text-[0.8rem] font-semibold text-ink">
          Business challenges <span className="font-normal text-muted">(optional)</span>
        </label>
        <div className="relative">
          <MessageSquareText className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted" aria-hidden="true" />
          <textarea id={`${idPrefix}-message`} name="message" rows={2} className={cn(input, "resize-y")} placeholder="e.g. low traffic, few leads, not showing on Google Maps…" />
        </div>
      </div>
      {state.status === "error" && !state.fieldErrors && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{state.message}</p>}
      <button
        type="submit"
        disabled={pending}
        className="btn-fx mt-1 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-whatsapp px-6 text-base font-semibold text-white shadow-[0_10px_24px_-12px_rgb(37_211_102)] hover:brightness-95 disabled:opacity-70"
      >
        {pending ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : whatsappHref ? <BrandIcon platform="whatsapp" className="size-5" /> : <Send className="size-5" aria-hidden="true" />}
        {pending ? "Sending…" : submitLabel || (whatsappHref ? "Chat on WhatsApp" : "Get my free audit")}
      </button>
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
        <li className="flex items-center gap-1"><Zap className="size-3.5 text-primary" aria-hidden="true" /> {responseTime}</li>
        <li className="flex items-center gap-1"><ShieldCheck className="size-3.5 text-primary" aria-hidden="true" /> Your information is safe</li>
      </ul>
    </form>
  );
}
