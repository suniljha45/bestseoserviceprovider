/**
 * Content types. These mirror the Supabase tables designed in docs/ARCHITECTURE.md §5,
 * so that Phase 5 can swap the seed data source for Supabase without touching components.
 */

export type Status = "draft" | "published" | "archived";

export interface MediaRef {
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface CtaLink {
  label: string;
  url: string;
  variant?: "primary" | "secondary" | "outline" | "whatsapp" | "ghost";
  newTab?: boolean;
}

/* ---------- website_settings ---------- */
export interface WebsiteSettings {
  general: {
    siteName: string;
    tagline: string;
    siteUrl: string;
    logo: MediaRef | null; // null → render built-in wordmark
    favicon: string | null;
  };
  branding: {
    primary: string;
    primaryDark: string;
    accent: string;
    accentHover: string;
    secondary: string;
    dark: string;
  };
  contact: {
    email: string;
    phone: string;
    phoneAlt?: string;
    address: string;
    hours?: string;
  };
  whatsapp: {
    enabled: boolean;
    number: string; // E.164 digits only, e.g. 919876543210
    defaultMessage: string;
    showFloatingButton: boolean;
    pageOverrides: { path: string; number?: string; message?: string }[];
  };
  topBar: {
    enabled: boolean;
    text: string;
  };
  headerCtas: CtaLink[];
  footer: {
    about: string;
    copyright: string; // {year} and {siteName} placeholders
    /** Big statement on the left; *words* render in accent serif italic. */
    statement?: string;
    newsletter?: FooterNewsletter;
    visit?: FooterVisit;
    /** Full-width wordmark; *letters* render in the accent colour. Empty hides it. */
    wordmark?: string;
    /** Small line beside the copyright (e.g. registration or a promise). */
    tagline?: string;
    backToTop?: string;
  };
  seoDefaults: {
    titleTemplate: string; // e.g. "%s | bestseoserviceprovider"
    defaultTitle: string;
    defaultDescription: string;
    ogImage: string | null;
  };
  analytics: {
    gaMeasurementId: string | null;
    gscVerification: string | null;
  };
  maintenance: {
    enabled: boolean;
    title: string;
    message: string;
  };
  popup: SitePopupSettings;
}

/** Centred lead popup shown to visitors (admin → Popup). */
export interface FooterNewsletter {
  enabled: boolean;
  title: string;
  text: string;
  interests: string[];
  placeholder: string;
  button: string;
  /** Shown after signing up. {email} and {interests} placeholders. */
  success: string;
  resetLabel: string;
}

export interface FooterVisit {
  title: string;
  /** Open days: "mon-sat" | "mon-fri" | "all". Times are India time (HH:MM, 24h). */
  days: string;
  from: string;
  to: string;
}

export interface SitePopupSettings {
  enabled: boolean;
  badge: string;
  title: string; // *words* highlighted
  text: string;
  image: MediaRef | null;
  content: "form" | "button";
  services: string[];
  submitLabel: string;
  cta: CtaLink | null;
  delaySeconds: number;
  exitIntent: boolean;
  showOn: "all" | "home" | "paths";
  paths: string[];
  excludePaths: string[];
  frequency: "session" | "day" | "week" | "always";
}

/* ---------- navigation_menus ---------- */
export interface MenuItem {
  label: string;
  url: string;
  newTab?: boolean;
  description?: string;
  children?: MenuItem[]; // groups in mega menu → items
}

export interface NavigationMenu {
  location: "header" | "footer" | "legal";
  items: MenuItem[];
  isEnabled: boolean;
}

/* ---------- social_links ---------- */
export type SocialPlatform =
  | "facebook"
  | "instagram"
  | "linkedin"
  | "youtube"
  | "x"
  | "pinterest"
  | "telegram"
  | "custom";

export interface SocialLink {
  id: string;
  platform: SocialPlatform;
  label: string;
  url: string;
  showIn: ("header" | "footer" | "contact")[];
  isEnabled: boolean;
  sortOrder: number;
}

/* ---------- page_sections ---------- */
export interface SectionStyle {
  background?: "white" | "surface" | "primary-soft" | "dark" | "primary";
  paddingY?: "sm" | "md" | "lg";
}

interface SectionBase<T extends string, D> {
  id: string;
  type: T;
  isEnabled: boolean;
  sortOrder: number;
  style?: SectionStyle;
  data: D;
}

export interface Heading {
  eyebrow?: string;
  title: string;
  /** Words wrapped in *asterisks* render in the accent colour. */
  subtitle?: string;
}

export type HeroSection = SectionBase<
  "hero",
  {
    eyebrow?: string;
    title: string;
    description: string;
    ctas: CtaLink[];
    image: MediaRef | null;
    note?: string;
    highlights?: string[];
    /** Optional "enter your website" box; submitting opens targetPage?website=… */
    urlForm?: { enabled: boolean; placeholder: string; buttonLabel: string; targetPage: string };
    /** Full-width background video behind the hero text (replaces the side image/illustration). */
    backgroundVideo?: { url: string; mobileUrl?: string; poster?: string } | null;
    /** Stats bar shown over the background video (e.g. 10+ Years of experience). */
    stats?: { value: string; label: string }[];
  }
>;

export interface StatItem {
  value: string;
  label: string;
  /** "report" layout only ↓ */
  icon?: string;
  /** Value for the second period (e.g. all time). */
  valueAll?: string;
  trend?: string;
  trendAll?: string;
  /** Monthly points, oldest first (comma separated in the admin). */
  series?: number[];
  /** Quarterly points for the second period, oldest first. */
  seriesAll?: number[];
  /** Word after the number in the chart tooltip, e.g. "projects". */
  unit?: string;
}

export type StatsSection = SectionBase<
  "stats",
  Heading & {
    items: StatItem[];
    /** "cards" (default) or "report": toggle + sparkline cards. */
    layout?: "cards" | "report";
    periodLabel?: string;
    periodAllLabel?: string;
    /** Last month of the monthly series, "YYYY-MM". */
    endMonth?: string;
    updatedLabel?: string;
    /** Shows a "Sample figures" label until real numbers are entered. */
    sample?: boolean;
  }
>;

export type TrustStripSection = SectionBase<
  "trust_strip",
  { title?: string; items: string[] }
>;

export type CardGridSection = SectionBase<
  "card_grid",
  Heading & {
    columns?: 2 | 3 | 4;
    items: { icon?: string; title: string; text: string; link?: CtaLink }[];
  }
>;

export interface PricingPlan {
  name: string;
  price: string;
  period?: string;
  description?: string;
  badge?: string;
  features: string[];
  cta: CtaLink;
  secondaryCta?: CtaLink;
  highlighted?: boolean;
  /** Package builder: weeks from kickoff to the first live results/launch. */
  setupWeeks?: number;
}

export interface PricingAddon {
  name: string;
  description?: string;
  /** Price in rupees; for "percent" add-ons this is the % added to the first invoice. */
  price: number;
  /** "month" = added every month, "once" = one-time, "percent" = % on the first invoice (rush). */
  billing: "month" | "once" | "percent";
  /** Weeks added per unit (negative = faster); for "percent" add-ons, % of the timeline saved. */
  weeks?: number;
  /** Up to this many units (1 = simple on/off). */
  max?: number;
  /** Plans (by name) that include this add-on, or one unit of it, for free. */
  includedIn?: string[];
  /** "all" = fully included in those plans, "one" = first unit free. */
  includedMode?: "all" | "one";
}

export interface PricingBuilder {
  title?: string;
  subtitle?: string;
  addonsTitle?: string;
  addons: PricingAddon[];
  /** Timeline phases with their share of the weeks, e.g. Audit 25. */
  phases?: { label: string; percent: number }[];
  /** Payment split of the first invoice, e.g. On booking 40. */
  split?: { label: string; percent: number }[];
  ctaLabel?: string;
  ctaUrl?: string;
  note?: string;
}

export interface PricingCompareGroup {
  group: string;
  /** values: one per plan, in plan order — "yes" ✓, "no" –, or any short text */
  rows: { feature: string; values: string[] }[];
}

export type PricingSection = SectionBase<
  "pricing",
  Heading & {
    plans: PricingPlan[];
    /** Months free when paying yearly; 0 / empty hides the Monthly–Yearly toggle. */
    yearlyMonthsFree?: number;
    compare?: PricingCompareGroup[];
    /** "Pick a plan, then build it out" builder under the cards (replaces the old compare table). */
    builder?: PricingBuilder;
  }
>;

export type PricingTableSection = SectionBase<
  "pricing_table",
  Heading & {
    plans: { name: string; price: string; period?: string; highlighted?: boolean; cta: CtaLink }[];
    rows: { feature: string; values: (string | boolean)[] }[];
  }
>;

export type ProcessSection = SectionBase<
  "process",
  Heading & { steps: { title: string; text: string }[] }
>;

export interface TestimonialItem {
  quote: string;
  name: string;
  role: string;
  rating?: number;
  /** Wall layout: service the review is about (also the filter chip). */
  tag?: string;
  /** Wall layout: exact phrase inside the quote shown on a highlighter. */
  highlight?: string;
  /** Wall layout: e.g. "Nov 2026". */
  date?: string;
  /** Wall layout: show a verified tick (only for reviews you can verify). */
  verified?: boolean;
}

export type TestimonialsSection = SectionBase<
  "testimonials",
  Heading & {
    /** "grid" (cards) or "wall" (auto-scrolling review wall with filters). */
    layout?: "grid" | "wall" | "social";
    /** Review-wall wording. {n} = number of reviews, {tag} = selected filter. */
    labels?: { score?: string; countAll?: string; countFiltered?: string; allChip?: string; bar?: string };
    cta?: CtaLink | null;
    items: TestimonialItem[];
  }
>;

export const LOGO_MARKS = [
  "leaf", "flame", "mountain", "cpu", "utensils", "paw", "dumbbell", "smile", "shirt", "sofa", "basket", "sun",
  "coffee", "stethoscope", "building", "graduation", "wrench", "flower", "feather", "zap", "tent", "wheat", "shield", "hammer",
] as const;
export const LOGO_TYPE_STYLES = ["serif", "serif-italic", "sans-heavy", "sans-caps", "mono", "sans-light"] as const;

export interface LogoCarouselItem {
  name: string;
  place: string;
  industry?: string;
  mark: (typeof LOGO_MARKS)[number];
  color: string;
  typeStyle?: (typeof LOGO_TYPE_STYLES)[number];
  quote?: string;
  author?: string;
  statValue?: string;
  statLabel?: string;
  /** Sample content shows a "Sample" label in the quote panel. Untick once it is a real client. */
  sample?: boolean;
}

export type LogoCarouselSection = SectionBase<"logo_carousel", Heading & { items: LogoCarouselItem[]; hint?: string }>;

export interface NewsletterData {
  badge?: string;
  /** *Last words* render in accent serif italic. */
  title: string;
  text?: string;
  interests: string[];
  placeholder?: string;
  button: string;
  /** Initials shown as small avatars beside the proof line (optional). */
  avatars?: string[];
  /** e.g. "Read by 1,200 business owners" — only use real numbers. Empty hides the row. */
  proof?: string;
  stamp?: string;
  /** {email} and {interests} placeholders. */
  success: string;
  resetLabel?: string;
}

export type NewsletterSection = SectionBase<"newsletter", NewsletterData>;

export type CaseStudiesSection = SectionBase<
  "case_studies",
  Heading & {
    items: {
      client: string;
      industry: string;
      challenge: string;
      result: string;
      metrics: { label: string; value: string }[];
      link?: CtaLink;
    }[];
  }
>;

export type FaqSection = SectionBase<
  "faq",
  Heading & {
    items: { question: string; answer: string }[];
    /** Optional image beside the questions (image left, questions right). */
    image?: MediaRef | null;
  }
>;

export interface CtaTeamMember {
  name: string;
  /** e.g. "SEO Strategist" — shown under the name */
  role?: string;
  photo?: MediaRef | null;
  /** Optional own WhatsApp number (digits with country code); falls back to the site number. */
  whatsapp?: string;
  /** Pre-filled WhatsApp message; {name} is replaced with the member name. */
  message?: string;
  /** e.g. "replies in minutes" / "usually replies within 10 min" */
  replyTime?: string;
}

export type CtaSection = SectionBase<
  "cta",
  {
    title: string;
    text?: string;
    ctas: CtaLink[];
    /** "band" = classic coloured band; "team" = talk-to-a-strategist card with WhatsApp contacts. */
    layout?: "band" | "team";
    points?: string[];
    meta?: { value: string; label: string }[];
    team?: CtaTeamMember[];
    /** Office hours in India time, used for the "online now" badge. */
    hours?: { from: string; to: string; days: string };
    call?: { title: string; text?: string; cta?: CtaLink | null } | null;
    /** Team-card wording. {time} = office opening time, {reply} = the person's reply-time text. */
    labels?: { online?: string; offline?: string; personOnline?: string; personOffline?: string; chat?: string };
  }
>;

export type RichTextSection = SectionBase<
  "rich_text",
  Heading & { html: string; image?: MediaRef | null; imagePosition?: "left" | "right" }
>;

export type ToolsSection = SectionBase<
  "tools",
  Heading & { limit?: number; cta?: CtaLink }
>;

export type OffersSection = SectionBase<"offers", Heading>;

export type BlogFeedSection = SectionBase<
  "blog_feed",
  Heading & { limit?: number; featuredOnly?: boolean; cta?: CtaLink }
>;

export type ContactFormSection = SectionBase<
  "contact_form",
  Heading & { services: string[]; showContactDetails?: boolean }
>;

export type ProjectFormSection = SectionBase<
  "project_form",
  Heading & {
    services: string[];
    submitLabel?: string;
    sideTitle?: string;
    showContactDetails?: boolean;
    sideItems?: { label: string; value: string; href?: string }[];
    stepsTitle?: string;
    steps?: string[];
    quote?: { text: string; author: string; role?: string } | null;
  }
>;

export type PageSection =
  | HeroSection
  | StatsSection
  | TrustStripSection
  | CardGridSection
  | PricingSection
  | PricingTableSection
  | ProcessSection
  | TestimonialsSection
  | CaseStudiesSection
  | FaqSection
  | CtaSection
  | RichTextSection
  | ToolsSection
  | OffersSection
  | BlogFeedSection
  | ContactFormSection
  | ProjectFormSection
  | LogoCarouselSection
  | NewsletterSection;

export type SectionType = PageSection["type"];

/* ---------- pages ---------- */
export interface Page {
  id: string;
  title: string;
  slug: string; // "" for homepage, "services/seo" etc.
  template: "home" | "default" | "service" | "package" | "industry" | "legal" | "landing";
  status: Status;
  isEnabled: boolean;
  disabledBehavior: "404" | "redirect";
  disabledRedirectUrl?: string;
  banner?: {
    eyebrow?: string;
    title: string;
    description?: string;
    image?: MediaRef | null;
  };
  metaTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  ogImage?: string | null;
  robots: "index" | "noindex";
  sortOrder: number;
  sections: PageSection[];
  updatedAt: string;
}

/* ---------- blogs ---------- */
export interface BlogCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
}

export interface BlogTag {
  id: string;
  name: string;
  slug: string;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  featuredImage: MediaRef | null;
  author: { name: string; role?: string };
  categoryId: string;
  tagIds: string[];
  status: "draft" | "scheduled" | "published";
  publishedAt: string; // ISO
  isFeatured: boolean;
  seoTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  relatedIds?: string[];
  readingMinutes: number;
}

/* ---------- offers ---------- */
export interface Offer {
  id: string;
  title: string;
  description: string;
  banner: MediaRef | null;
  cta: CtaLink | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  placement: "top_bar" | "homepage_section" | "hero_banner";
  priority: number;
}

/* ---------- seo_tools ---------- */
export type ToolAvailability =
  | "ready" // runs fully in-house
  | "server" // in-house, needs server handler (Phase 6)
  | "requires_api"; // needs an external provider key

export interface SeoTool {
  key: string;
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  icon: string;
  category: "content" | "technical" | "keywords" | "links" | "ai" | "performance";
  availability: ToolAvailability;
  provider?: string; // e.g. "Google PageSpeed Insights API", "DataForSEO"
  isEnabled: boolean;
  sortOrder: number;
}
