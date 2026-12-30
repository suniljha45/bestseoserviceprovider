"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { Building2, CheckCircle2, ChevronDown, Loader2, Mail, RefreshCw, Send, ShieldCheck, User } from "lucide-react";
import { submitInquiry, type InquiryState } from "@/app/actions/inquiry";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { cn } from "@/lib/utils";

const initial: InquiryState = { status: "idle" };
const DIGITS_RE = /^[\d\s()-]{6,20}$/;
const DOMAIN_RE = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/.*)?$/i;

const CODES = [
  { iso: "IN", code: "+91", name: "India" },
  { iso: "US", code: "+1", name: "United States / Canada" },
  { iso: "GB", code: "+44", name: "United Kingdom" },
  { iso: "AU", code: "+61", name: "Australia" },
  { iso: "AE", code: "+971", name: "United Arab Emirates" },
  { iso: "SG", code: "+65", name: "Singapore" },
  { iso: "DE", code: "+49", name: "Germany" },
  { iso: "NP", code: "+977", name: "Nepal" },
] as const;

/** Small Indian flag (flag emoji don't render on Windows). Other countries show their code. */
function Flag({ iso }: { iso: string }) {
  if (iso !== "IN") return <span className="rounded bg-surface px-1 text-[0.65rem] font-bold text-muted">{iso}</span>;
  return (
    <svg viewBox="0 0 30 20" className="h-3.5 w-5 rounded-[2px] shadow-[0_0_0_1px_rgb(0_0_0/0.08)]" aria-hidden="true">
      <rect width="30" height="20" fill="#fff" />
      <rect width="30" height="6.67" fill="#ff9933" />
      <rect y="13.33" width="30" height="6.67" fill="#138808" />
      <circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" strokeWidth="0.7" />
    </svg>
  );
}

const rand = () => 1 + Math.floor(Math.random() * 9);

/**
 * Compact lead form (popup and blog sidebar): company/website, full name*, phone* with country code,
 * email, and a small sum to keep bots out. Submitting saves the lead (Admin → Inquiries) and opens
 * WhatsApp with the details filled in.
 */
export function QuickLeadForm({
  sourcePage,
  whatsappHref,
  responseTime,
  idPrefix = "q",
}: {
  sourcePage: string;
  whatsappHref: string | null;
  responseTime: string;
  /** Prefix for element ids, so two forms can share a page (e.g. the popup and a sidebar). */
  idPrefix?: string;
}) {
  const [state, action, pending] = useActionState(submitInquiry, initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [iso, setIso] = useState<string>("IN");
  const [sum, setSum] = useState<[number, number] | null>(null);
  const startedRef = useRef<HTMLInputElement>(null);
  const answerRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (startedRef.current) startedRef.current.value = String(Date.now());
    // Numbers are picked in the browser so the server render and the first paint always match.
    const t = setTimeout(() => setSum([rand(), rand()]), 0);
    return () => clearTimeout(t);
  }, []);
  const newSum = () => {
    setSum([rand(), rand()]);
    if (answerRef.current) answerRef.current.value = "";
  };

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center py-5 text-center" role="status">
        <CheckCircle2 className="size-12 text-success" aria-hidden="true" />
        <p className="mt-3 text-lg font-semibold text-ink">Thank you — we&apos;ve got your details.</p>
        <p className="mt-1 text-sm text-muted">{responseTime}. Reference: {state.id}</p>
        {whatsappHref && (
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-whatsapp px-5 py-3 font-semibold text-white">
            <BrandIcon platform="whatsapp" className="size-5" /> Open WhatsApp
          </a>
        )}
      </div>
    );
  }

  const serverErr = (f: string) => (state.status === "error" ? state.fieldErrors?.[f]?.[0] : undefined);
  const err = (f: string) => errors[f] ?? serverErr(f);
  const code = CODES.find((c) => c.iso === iso)?.code ?? "+91";

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const local = String(fd.get("phone_local") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim();
    const company = String(fd.get("company") ?? "").trim();
    const answer = String(fd.get("cap_ans") ?? "").trim();
    const next: Record<string, string> = {};
    if (name.length < 2) next.name = "Please enter your name";
    if (!DIGITS_RE.test(local)) next.phone = "Please enter a valid phone number";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) next.email = "Please check your email";
    if (!sum || Number(answer) !== sum[0] + sum[1]) next.cap = "Please solve the sum";
    setErrors(next);
    if (Object.keys(next).length) {
      if (next.cap) newSum();
      return;
    }

    // What the server stores: full phone with country code; a domain goes to "website", a company name to the message.
    const phone = `${code} ${local}`;
    fd.set("phone", phone);
    if (company && DOMAIN_RE.test(company)) fd.set("website", company);
    else if (company) fd.set("message", `Company: ${company}`);
    fd.set("cap_a", String(sum![0]));
    fd.set("cap_b", String(sum![1]));

    // Open WhatsApp in the same click (popup blockers allow it), with the details pre-filled.
    // Submit saves the inquiry (Admin → Inquiries); no chat window is opened.
    startTransition(() => action(fd));
  };

  // Inputs: icon + bold label-style placeholder inside, like a compact booking form.
  const box = (bad?: boolean) =>
    cn(
      "flex h-11 items-center gap-2.5 rounded-lg border bg-white px-3 transition-shadow focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
      bad ? "border-red-400" : "border-line",
    );
  const inputCls = "h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:font-semibold placeholder:text-ink/80 sm:text-[0.95rem]";
  const field = (name: string, label: string, Icon: typeof User, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={`${idPrefix}-${name}`} className="sr-only">{label}</label>
      <div className={box(!!err(name))}>
        <Icon className="size-[1.1rem] shrink-0 text-ink/70" aria-hidden="true" />
        <input
          id={`${idPrefix}-${name}`}
          name={name}
          placeholder={label}
          className={inputCls}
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
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
      <input type="hidden" name="sourcePage" value={sourcePage} />
      <input type="hidden" name="variant" value="quick" />
      <input ref={startedRef} type="hidden" name="form_started_at" defaultValue="" />
      <div style={{ display: "none" }} aria-hidden="true">
        <input name="hp_extra_info" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      {field("company", "Company / website", Building2, { autoComplete: "organization" })}
      {field("name", "Full name *", User, { autoComplete: "name", required: true })}

      {/* Phone with country code */}
      <div>
        <label htmlFor={`${idPrefix}-phone`} className="sr-only">Phone number *</label>
        <div className={box(!!err("phone"))}>
          <span className="relative flex shrink-0 items-center gap-1.5 border-r border-line pr-2.5">
            <Flag iso={iso} />
            <ChevronDown className="size-3.5 text-muted" aria-hidden="true" />
            <span className="text-[0.95rem] font-medium text-ink">{code}</span>
            <select
              value={iso}
              onChange={(e) => setIso(e.target.value)}
              aria-label="Country code"
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              {CODES.map((c) => <option key={c.iso} value={c.iso}>{c.name} ({c.code})</option>)}
            </select>
          </span>
          <input
            id={`${idPrefix}-phone`}
            name="phone_local"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="Phone number *"
            className={inputCls}
            aria-invalid={!!err("phone")}
            aria-describedby={err("phone") ? `${idPrefix}-e-phone` : undefined}
          />
        </div>
        {err("phone") && <p id={`${idPrefix}-e-phone`} className="mt-1 text-xs text-red-600">{err("phone")}</p>}
      </div>

      {field("email", "Email ID", Mail, { type: "email", autoComplete: "email" })}

      {/* Small sum against bots */}
      <div>
        <div className={cn("flex min-w-0 items-center gap-2 rounded-lg border bg-primary-soft/40 px-2.5 py-2 sm:gap-3 sm:px-3", err("cap") ? "border-red-400" : "border-line")}>
          <ShieldCheck className="size-5 shrink-0 text-primary-dark" aria-hidden="true" />
          <span className="shrink-0 rounded-md bg-primary-dark px-2.5 py-1.5 text-sm font-bold tabular-nums text-white" aria-hidden="true">
            {sum ? `${sum[0]} + ${sum[1]}` : "…"}
          </span>
          <span className="text-muted" aria-hidden="true">=</span>
          <label htmlFor={`${idPrefix}-cap`} className="sr-only">{sum ? `What is ${sum[0]} plus ${sum[1]}?` : "Answer"}</label>
          <input
            ref={answerRef}
            id={`${idPrefix}-cap`}
            name="cap_ans"
            inputMode="numeric"
            maxLength={2}
            placeholder="?"
            autoComplete="off"
            className="h-9 w-14 min-w-0 rounded-md border border-line bg-white text-center text-base font-semibold text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            aria-invalid={!!err("cap")}
          />
          <button type="button" onClick={newSum} aria-label="New sum" className="ml-auto grid size-8 place-items-center rounded-full text-primary-dark transition-colors hover:bg-white">
            <RefreshCw className="size-4" aria-hidden="true" />
          </button>
        </div>
        {err("cap") && <p className="mt-1 text-xs text-red-600">{err("cap")}</p>}
      </div>

      {state.status === "error" && !state.fieldErrors && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{state.message}</p>}
      {/* One button: saves the details in Admin → Inquiries. */}
      <button
        type="submit"
        disabled={pending}
        className="btn-fx inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary-dark px-4 text-base font-semibold text-white shadow-[0_10px_24px_-12px_var(--color-primary-dark)] hover:brightness-110 disabled:opacity-70"
        >
        {pending ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Send className="size-[1.1rem]" aria-hidden="true" />}
        {pending ? "Sending…" : "Submit"}
      </button>
      <p className="text-center text-xs text-muted">{responseTime} · Your information is safe</p>
    </form>
  );
}
