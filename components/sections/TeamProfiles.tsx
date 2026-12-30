import Image from "next/image";
import type { SocialPlatform, TeamProfilesSection } from "@/lib/content/types";
import { Accent } from "@/components/ui/Accent";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { jsonLd } from "@/lib/seo";
import { absoluteUrl, cn } from "@/lib/utils";
import type { SectionContext } from "./shared";

const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join("").toUpperCase();

/** Only real profile links on the expected sites are rendered. */
const SITES: Record<"linkedin" | "facebook" | "instagram" | "x", RegExp> = {
  linkedin: /^https:\/\/([a-z]{2,3}\.)?(www\.)?linkedin\.com\//i,
  facebook: /^https:\/\/(www\.|m\.)?facebook\.com\//i,
  instagram: /^https:\/\/(www\.)?instagram\.com\//i,
  x: /^https:\/\/(www\.)?(x|twitter)\.com\//i,
};
const LABEL = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram", x: "X" } as const;
const safe = (site: keyof typeof SITES, url?: string) => (url && SITES[site].test(url.trim()) ? url.trim() : null);

/**
 * "Meet the team": a brand-colour band with the heading, white cards overlapping it, each with a
 * square photo (black and white, in colour on hover; initials without a photo), the name in
 * capitals, the role in the brand colour, a short bio and social icons.
 * 3 across on desktop, 2 on tablets, stacked on phones. Emits Person JSON-LD for E-E-A-T.
 */
export function TeamProfilesBlock({ section, ctx }: { section: TeamProfilesSection; ctx: SectionContext }) {
  const d = section.data;
  // Without a page banner this heading is the page's H1.
  const Heading = ctx.bannerHidden ? "h1" : "h2";
  const members = (d.members ?? []).filter((m) => m.name?.trim());
  if (!members.length) return null;
  const org = { "@type": "Organization", name: ctx.settings.general.siteName, url: ctx.settings.general.siteUrl };
  const people = members.map((m) => {
    const sameAs = (Object.keys(SITES) as (keyof typeof SITES)[]).map((s) => safe(s, m[s])).filter(Boolean);
    return {
      "@context": "https://schema.org",
      "@type": "Person",
      name: m.name,
      jobTitle: m.role || undefined,
      description: m.bio || undefined,
      image: m.photo?.url ? absoluteUrl(ctx.settings.general.siteUrl, m.photo.url) : undefined,
      sameAs: sameAs.length ? sameAs : undefined,
      knowsAbout: m.tags?.length ? m.tags : undefined,
      worksFor: org,
    };
  });

  return (
    <section className="relative pb-14 md:pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(people)} />
      {/* Brand band behind the heading and the top of the cards */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[22rem] bg-[linear-gradient(135deg,var(--color-primary-dark),var(--color-primary))] md:h-[24rem]" />
      <div className="container-site relative pt-14 md:pt-20">
        <div data-reveal className="mx-auto max-w-3xl text-center">
          {d.eyebrow && <p className="text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-white/80">{d.eyebrow}</p>}
          <Heading className="mt-2 text-[clamp(1.8rem,3.6vw,2.75rem)] leading-tight !text-white [&_.accent]:!text-secondary">
            <Accent text={d.title} />
          </Heading>
          {d.subtitle && <p className="mx-auto mt-3 max-w-2xl text-white/85">{d.subtitle}</p>}
        </div>

        <ul
          data-stagger
          className={cn(
            "mx-auto mt-10 grid gap-6 md:mt-12",
            members.length === 1 ? "max-w-sm" : members.length === 2 ? "max-w-3xl sm:grid-cols-2" : "max-w-6xl sm:grid-cols-2 lg:grid-cols-3",
          )}
        >
          {members.map((m) => {
            const socials = (Object.keys(SITES) as (keyof typeof SITES)[])
              .map((s) => ({ site: s, url: safe(s, m[s]) }))
              .filter((s): s is { site: keyof typeof SITES; url: string } => Boolean(s.url));
            return (
              <li key={m.name} className="group flex flex-col items-center bg-white px-6 pb-7 pt-6 text-center shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)] sm:px-8">
                {/* Square photo, black and white until hovered */}
                <div className="relative aspect-square w-full max-w-[200px] overflow-hidden bg-surface">
                  {m.photo?.url ? (
                    <Image
                      src={m.photo.url}
                      alt={m.photo.alt || `${m.name}, ${m.role}`}
                      fill
                      sizes="200px"
                      className="object-cover grayscale transition-all duration-500 group-hover:scale-105 group-hover:grayscale-0"
                    />
                  ) : (
                    <span aria-hidden="true" className="absolute inset-0 grid place-items-center bg-[linear-gradient(135deg,var(--color-primary-soft),white)] text-5xl font-bold text-primary-dark">
                      {initialsOf(m.name)}
                    </span>
                  )}
                </div>
                <h3 className="mt-6 text-lg font-bold uppercase tracking-[0.06em] md:text-xl">{m.name}</h3>
                {m.role && <p className="mt-1.5 text-sm font-semibold text-primary">{m.role}</p>}
                {m.bio && <p className="mt-4 text-[0.95rem] leading-relaxed text-muted">{m.bio}</p>}
                {socials.length > 0 && (
                  <ul className="mt-auto flex items-center justify-center gap-4 pt-5">
                    {socials.map((s) => (
                      <li key={s.site}>
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer me"
                          aria-label={`${m.name} on ${LABEL[s.site]}`}
                          className="grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-primary hover:text-white"
                        >
                          <BrandIcon platform={s.site as SocialPlatform} className="size-[1.1rem]" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
