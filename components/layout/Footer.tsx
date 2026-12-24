import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { getCurrentYear, getMenu, getSettings, getSocialLinks } from "@/lib/content/repository";
import { seedSettings } from "@/lib/content/seed/settings";
import { Logo } from "@/components/ui/Logo";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { BackToTop, NewsletterCard, OpeningHours, Wordmark } from "./FooterParts";

/** Renders *words* in the footer statement as accent serif italic. */
function Statement({ text }: { text: string }) {
  return text.split(/(\*[^*]+\*)/g).map((part, i) =>
    part.length > 2 && part.startsWith("*") && part.endsWith("*") ? (
      <em key={i} className="font-serif font-normal italic tracking-normal text-accent">
        {part.slice(1, -1)}
      </em>
    ) : (
      part
    ),
  );
}

export async function Footer() {
  const [settings, columns, legal, social, year] = await Promise.all([
    getSettings(),
    getMenu("footer"),
    getMenu("legal"),
    getSocialLinks(),
    getCurrentYear(),
  ]);
  const f = settings.footer;
  const defaults = seedSettings.footer;
  const newsletter = f.newsletter ?? defaults.newsletter!;
  const visit = { ...defaults.visit!, ...f.visit };
  const statement = f.statement ?? defaults.statement ?? "";
  const wordmark = f.wordmark ?? defaults.wordmark ?? "";
  const footerSocial = social.filter((s) => s.showIn.includes("footer"));
  const copyright = f.copyright.replace("{year}", String(year)).replace("{siteName}", settings.general.siteName);
  const c = settings.contact;

  return (
    <footer className="relative overflow-hidden border-t border-ink/10 bg-paper text-ink">
      {/* Statement + newsletter */}
      <div className="container-site grid items-start gap-10 pt-16 pb-12 md:pt-24 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div>
          <Logo general={settings.general} />
          {statement && (
            <p className="mt-8 max-w-[14ch] text-[clamp(2.4rem,5.2vw,4rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink">
              <Statement text={statement} />
            </p>
          )}
          {f.about && <p className="mt-6 max-w-md text-[0.95rem] leading-relaxed text-body">{f.about}</p>}
        </div>
        {/* Hidden by CSS on pages that already show the newsletter section. */}
        {newsletter.enabled && <div className="footer-newsletter"><NewsletterCard data={newsletter} /></div>}
      </div>

      {/* Visit + link columns */}
      <div className="container-site">
        <div className="grid gap-10 border-t border-ink/10 py-12 sm:grid-cols-2 lg:grid-cols-[1.35fr_repeat(3,1fr)]">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{visit.title}</h2>
            <ul className="mt-4 space-y-2.5 text-[0.92rem]">
              {c.address && (
                <li className="flex gap-2.5">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{c.address}</span>
                </li>
              )}
              {c.phone && (
                <li className="flex gap-2.5">
                  <Phone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="footer-link">{c.phone}</a>
                </li>
              )}
              {c.email && (
                <li className="flex gap-2.5">
                  <Mail className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <a href={`mailto:${c.email}`} className="footer-link break-all">{c.email}</a>
                </li>
              )}
            </ul>
            <OpeningHours visit={visit} />
          </div>

          {columns.map((col) => (
            <nav key={col.label} aria-label={col.label}>
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{col.label}</h2>
              <ul className="mt-4 space-y-2.5 text-[0.95rem]">
                {(col.children ?? []).map((l) => (
                  <li key={l.url + l.label}>
                    <Link href={l.url} className="footer-link">{l.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      {wordmark && (
        <div className="overflow-hidden px-2 pt-4 pb-6 md:pb-10">
          <Wordmark text={wordmark} />
        </div>
      )}

      {/* Bottom bar */}
      <div className="border-t border-ink/10">
        <div className="container-site flex flex-col gap-6 py-6 text-[0.85rem] text-body lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p>{copyright}</p>
            {f.tagline && <p className="text-muted">{f.tagline}</p>}
          </div>
          {legal.length > 0 && (
            <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
              {legal.map((l) => (
                <li key={l.url}>
                  <Link href={l.url} className="footer-link">{l.label}</Link>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {footerSocial.length > 0 && (
              <ul className="flex gap-2">
                {footerSocial.map((s) => (
                  <li key={s.id}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.label}
                      className="grid size-11 place-items-center rounded-full border border-ink/15 bg-white text-ink transition-all duration-300 hover:-translate-y-0.5 hover:border-primary hover:bg-primary hover:text-white"
                    >
                      <BrandIcon platform={s.platform} className="size-[1.05rem]" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <BackToTop label={f.backToTop || "Back to top"} />
          </div>
        </div>
      </div>
    </footer>
  );
}
