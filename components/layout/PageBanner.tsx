import Link from "next/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { Accent } from "@/components/ui/Accent";
import type { MediaRef } from "@/lib/content/types";

export interface Crumb {
  label: string;
  href?: string;
}

export function PageBanner({
  eyebrow,
  title,
  description,
  image,
  crumbs,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  image?: MediaRef | null;
  crumbs: Crumb[];
}) {
  // One compact size on every page: the same 208px height on desktop (taller only for very long text).
  return (
    <section className="relative flex flex-col justify-center overflow-hidden bg-primary-soft py-7 md:min-h-[208px] md:py-8">
      {image && <Image src={image.url} alt="" fill priority className="object-cover opacity-15" sizes="100vw" />}
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 size-[320px] rounded-full bg-primary/10 blur-3xl" />
      <div className="container-site relative">
        <nav aria-label="Breadcrumb" className="mb-2.5">
          <ol className="flex flex-wrap items-center gap-1 text-[0.82rem] text-muted">
            {crumbs.map((c, i) => (
              <li key={i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-3.5" aria-hidden="true" />}
                {c.href ? <Link href={c.href} className="hover:text-primary-dark">{c.label}</Link> : <span aria-current="page" className="text-ink">{c.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
        {eyebrow && <p className="mb-1.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-primary-dark">{eyebrow}</p>}
        <h1 className="max-w-4xl text-[clamp(1.6rem,3vw,2.25rem)] leading-[1.18] [overflow-wrap:anywhere]">
          <Accent text={title} />
        </h1>
        {description && <p className="mt-2 max-w-3xl text-[0.95rem] leading-relaxed text-muted">{description}</p>}
      </div>
    </section>
  );
}
