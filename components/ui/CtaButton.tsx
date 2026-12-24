import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandIcon } from "./BrandIcon";
import { cn, isExternal } from "@/lib/utils";
import type { CtaLink } from "@/lib/content/types";

const VARIANTS = {
  // DESIGN.md: button-primary (blue fill → link blue on hover), secondary blue, outline = mist pill.
  primary: "rounded-lg border border-accent bg-accent text-white hover:border-accent-hover hover:bg-accent-hover",
  secondary: "rounded-lg border border-primary-deep bg-primary-deep text-white hover:border-primary-dark hover:bg-primary-dark",
  outline: "rounded-full border border-mist bg-mist text-ink hover:border-line-strong hover:bg-line-strong",
  whatsapp: "rounded-lg bg-whatsapp text-white shadow-[0_10px_24px_-12px_rgb(37_211_102)] hover:brightness-95",
  ghost: "rounded-lg text-primary-dark hover:text-primary",
} as const;

/**
 * CMS button. The special url "whatsapp:" resolves to the configured WhatsApp link
 * (pass `whatsappHref`); if WhatsApp is disabled the button is not rendered.
 */
export function CtaButton({
  cta,
  whatsappHref,
  size = "md",
  className,
  arrow,
}: {
  cta: CtaLink;
  whatsappHref?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
  arrow?: boolean;
}) {
  const href = cta.url === "whatsapp:" ? whatsappHref : cta.url;
  if (!href) return null;
  const variant = cta.variant ?? (cta.url === "whatsapp:" ? "whatsapp" : "primary");
  const classes = cn(
    "btn-fx inline-flex items-center justify-center gap-2 font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    size === "sm" && "px-4 py-2 text-sm",
    size === "md" && "px-6 py-3 text-[0.95rem]",
    size === "lg" && "px-7 py-3.5 text-base",
    VARIANTS[variant],
    className,
  );
  const content = (
    <>
      {variant === "whatsapp" && <BrandIcon platform="whatsapp" className="size-5" />}
      {cta.label}
      {arrow && <ArrowRight className="size-4" aria-hidden="true" />}
    </>
  );
  if (isExternal(href) || cta.newTab) {
    return (
      <a href={href} className={classes} target="_blank" rel="noopener noreferrer">
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {content}
    </Link>
  );
}
