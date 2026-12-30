import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import { getActiveOffers, getMenu, getSettings } from "@/lib/content/repository";
import { Logo } from "@/components/ui/Logo";
import { CtaButton } from "@/components/ui/CtaButton";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { formatPhone, telHref, whatsappLink } from "@/lib/utils";
import { NavMenu } from "./NavMenu";

/** Public header. By design it contains NO login / register / sign-up links. */
export async function Header() {
  const [settings, menu, topOffers] = await Promise.all([
    getSettings(),
    getMenu("header"),
    getActiveOffers("top_bar"),
  ]);
  const wa = whatsappLink(settings.whatsapp);
  const topOffer = topOffers[0];
  const topText = topOffer ? topOffer.title : settings.topBar.text;
  const phone = settings.contact.phone?.trim();

  return (
    <>
      {settings.topBar.enabled && (
        <div className="bg-dark text-[0.8rem] text-white/85">
          <div className="container-site flex items-center justify-between gap-4 py-2">
            <p className="truncate">
              {topOffer?.cta ? (
                <Link href={topOffer.cta.url} className="hover:text-secondary">
                  <span className="mr-2 rounded bg-accent px-1.5 py-0.5 text-[0.7rem] font-semibold uppercase text-white">Offer</span>
                  {topText}
                </Link>
              ) : (
                topText
              )}
            </p>
            <div className="hidden shrink-0 items-center gap-5 md:flex">
              <a href={`mailto:${settings.contact.email}`} className="flex items-center gap-1.5 hover:text-white">
                <Mail className="size-3.5" aria-hidden="true" /> {settings.contact.email}
              </a>
              <a href={`tel:${settings.contact.phone.replace(/\s/g, "")}`} className="flex items-center gap-1.5 hover:text-white">
                <Phone className="size-3.5" aria-hidden="true" /> {settings.contact.phone}
              </a>
              {wa && (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-whatsapp hover:brightness-110">
                  <BrandIcon platform="whatsapp" className="size-3.5" /> Chat on WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      )}
      <header className="site-header sticky top-0 z-40 border-b border-line">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/80"
        />
        <div className="container-site flex h-[72px] items-center justify-between gap-4 sm:gap-6">
          <Link href="/" className="min-w-0" aria-label={`${settings.general.siteName} home`}>
            <Logo general={settings.general} />
          </Link>
          <div className="flex min-w-0 items-center gap-2">
            {/* Tablets only: phones already have the Call | WhatsApp bar at the bottom. */}
            <div className="hidden items-center gap-2 md:flex xl:hidden">
              {phone && (
                <a href={telHref(phone)} aria-label={`Call ${formatPhone(phone)}`} className="grid size-11 place-items-center rounded-full border border-primary-dark/25 text-primary-dark">
                  <Phone className="size-5" aria-hidden="true" />
                </a>
              )}
              {wa && (
                <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp" className="grid size-11 place-items-center rounded-full bg-whatsapp text-white">
                  <BrandIcon platform="whatsapp" className="size-6" />
                </a>
              )}
            </div>
            <NavMenu
              items={menu}
              ctas={[
                phone && (
                  <a key="call" href={telHref(phone)} aria-label={`Call ${formatPhone(phone)}`} title={formatPhone(phone)} className="btn-fx inline-flex items-center gap-2 rounded-xl border border-primary-dark/25 bg-white px-3.5 py-2 text-sm font-semibold text-primary-dark hover:border-primary-dark">
                    <Phone className="size-4" aria-hidden="true" />
                    <span className="2xl:hidden">Call</span>
                    <span className="hidden 2xl:inline">{formatPhone(phone)}</span>
                  </a>
                ),
                wa && (
                  <a key="wa" href={wa} target="_blank" rel="noopener noreferrer" className="btn-fx inline-flex items-center gap-2 rounded-xl bg-whatsapp px-4 py-2 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgb(37_211_102)] hover:brightness-95">
                    <BrandIcon platform="whatsapp" className="size-[1.1rem]" /> WhatsApp
                  </a>
                ),
                ...settings.headerCtas.filter(() => !wa && !phone).map((c) => <CtaButton key={c.url} cta={c} size="sm" />),
              ].filter(Boolean)}
            />
          </div>
        </div>
      </header>
    </>
  );
}
