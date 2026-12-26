/**
 * Content fixes from the SEO review (idempotent; prints every change):
 *  - hides all sample/placeholder sections (sample reviews, "Client Name" testimonials, sample
 *    logos and case studies) and the repetitive homepage blocks
 *  - new hero headline about SEO, AEO & GEO, WhatsApp + Call as the main buttons
 *  - "How SEO, AEO & GEO help your business" section under the hero
 *  - recommended launch pricing, one highlighted plan, clearer names
 *  - smaller WhatsApp-first popup copy, one response-time message, no placeholder address
 *  - removes the "Placeholder — replace…" notes from the legal pages
 * Run: node --env-file=.env.local --import tsx scripts/apply-seo-review-fixes.mts
 */
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
type Row = { id: string; type: string; is_enabled: boolean; sort_order: number; data: Record<string, unknown> };
const RESPONSE = "We reply within 1 business day";

const hasSample = (d: unknown) => /sample|client name|replace (them|with)/i.test(JSON.stringify(d));

/* ---------- settings ---------- */
async function patchSetting(key: string, patch: Record<string, unknown>) {
  const { data } = await db.from("website_settings").select("value").eq("key", key).maybeSingle();
  const value = { ...((data?.value as object) ?? {}), ...patch };
  const r = await db.from("website_settings").upsert({ key, value, is_public: true }, { onConflict: "key" });
  console.log(`setting ${key}:`, r.error?.message ?? "updated");
}
const { data: contactRow } = await db.from("website_settings").select("value").eq("key", "contact").maybeSingle();
const address = String((contactRow?.value as { address?: string })?.address ?? "");
await patchSetting("contact", { responseTime: RESPONSE, ...(/your office address|city, country/i.test(address) ? { address: "" } : {}) });
await patchSetting("popup", {
  badge: "Free SEO audit",
  title: "Let's grow your business on Google with *SEO, AEO & GEO*",
  points: ["SEO – Higher Google search rankings", "AEO – Better visibility in AI-powered answers", "GEO – Improved visibility in generative AI search"],
  text: "Share a few details and we'll send you a personalised SEO audit with quick wins — free.",
  content: "form",
  submitLabel: "Chat on WhatsApp",
});
await patchSetting("top_bar", { text: `Get a free SEO audit of your website — ${RESPONSE.toLowerCase()}` });

/* ---------- every page: hide sample/placeholder sections ---------- */
const { data: pages } = await db.from("pages").select("id, slug, draft");
for (const p of pages!) {
  const { data: secs } = await db.from("page_sections").select("id, type, is_enabled, sort_order, data").eq("page_id", p.id);
  for (const s of (secs ?? []) as Row[]) {
    const sample = ["testimonials", "logo_carousel", "case_studies"].includes(s.type) && hasSample(s.data);
    if (sample && s.is_enabled) {
      const r = await db.from("page_sections").update({ is_enabled: false }).eq("id", s.id);
      console.log(`/${p.slug} ${s.type}:`, r.error?.message ?? "hidden (sample content)");
    }
    if (s.type === "rich_text" && /Placeholder/.test(String(s.data.html ?? ""))) {
      const html = String(s.data.html).replace(/<p>\s*<em>\s*Placeholder[^<]*<\/em>\s*<\/p>/gi, "").replace(/<p>\s*<em>\s*Placeholder content[^<]*<\/em>\s*<\/p>/gi, "");
      const r = await db.from("page_sections").update({ data: { ...s.data, html } }).eq("id", s.id);
      console.log(`/${p.slug} rich_text:`, r.error?.message ?? "placeholder note removed");
    }
  }
  if (p.draft) console.log(`  note: /${p.slug} has an unpublished draft — review it in the admin before publishing`);
}

/* ---------- homepage ---------- */
const { data: home } = await db.from("pages").select("id").eq("slug", "").single();
const { data: hs } = await db.from("page_sections").select("id, type, is_enabled, sort_order, data").eq("page_id", home!.id).order("sort_order");
const secs = hs as Row[];

// Simpler homepage: the industry chips and the second "why us" card grid repeat other sections.
for (const s of secs) {
  const repetitive = s.type === "trust_strip" || (s.type === "card_grid" && /knowledge, quality/i.test(String(s.data.title)));
  if (repetitive && s.is_enabled) console.log(`home ${s.type}:`, (await db.from("page_sections").update({ is_enabled: false }).eq("id", s.id)).error?.message ?? "hidden (repetitive)");
}

const hero = secs.find((s) => s.type === "hero")!;
const heroData = {
  ...hero.data,
  eyebrow: "SEO · AEO · GEO",
  title: "SEO, AEO & GEO services that get your business *found on Google and AI search*",
  description:
    "We help customers find you on Google search (SEO), in AI answers like ChatGPT and Google AI Overviews (AEO), and in generative AI search (GEO) — so more of the right people call or message you.",
  highlights: ["Free website audit", "Safe, Google-friendly methods", "Clear monthly reporting"],
  urlForm: { ...(hero.data.urlForm as object), enabled: false },
  ctas: [
    { label: "Chat on WhatsApp", url: "whatsapp:", variant: "whatsapp" },
    { label: "Call us", url: "tel:+916207788681", variant: "outline" },
  ],
};
console.log("home hero:", (await db.from("page_sections").update({ data: heroData }).eq("id", hero.id)).error?.message ?? "headline + WhatsApp/Call buttons");

const EXPLAINER = {
  eyebrow: "What we do",
  title: "How *SEO, AEO & GEO* help your business",
  subtitle: "Customers now search in three places. We make sure your business shows up in all of them.",
  columns: 3,
  items: [
    { icon: "search", title: "SEO — Search Engine Optimisation", text: "Ranks your website higher on Google for the searches your customers make, so you get steady traffic, calls and enquiries without paying for every click." },
    { icon: "bot", title: "AEO — Answer Engine Optimisation", text: "Structures your content so AI assistants and Google AI Overviews pick your business as the answer when people ask questions about your services." },
    { icon: "sparkles", title: "GEO — Generative Engine Optimisation", text: "Builds the mentions, facts and authority that generative AI search tools like ChatGPT, Gemini and Perplexity use when they recommend businesses." },
  ],
};
if (!secs.some((s) => s.type === "card_grid" && /SEO, AEO & GEO/.test(String(s.data.title)))) {
  for (const s of [...secs].reverse()) if (s.sort_order > hero.sort_order) await db.from("page_sections").update({ sort_order: s.sort_order + 1 }).eq("id", s.id);
  const ins = await db.from("page_sections").insert({ page_id: home!.id, type: "card_grid", data: EXPLAINER, style: { background: "white" }, is_enabled: true, sort_order: hero.sort_order + 1 });
  console.log("home explainer:", ins.error?.message ?? "added under the hero");
} else console.log("home explainer: already there");

const pricing = secs.find((s) => s.type === "pricing");
if (pricing) {
  const PRICES: Record<string, string> = { seo: "₹3,999", ppc: "₹6,999", "aeo & geo": "₹4,999", "digital marketing": "₹14,999" };
  const plans = (pricing.data.plans as Record<string, unknown>[]).map((p) => {
    const name = String(p.name).trim().replace(/\s+and\s+/i, " & ");
    const key = name.toLowerCase();
    const features = key === "ppc"
      ? ["Google Ads & social ads setup", "Ad copy & A/B testing", "Conversion tracking", "Bid & budget optimisation", "Monthly performance reporting"]
      : key === "digital marketing"
        ? ["SEO + PPC + social media", "Content calendar", "Landing page CRO", "Dedicated strategist", "Monthly performance reporting"]
        : p.features;
    return { ...p, name, price: PRICES[key] ?? p.price, period: "/month", features, highlighted: key === "aeo & geo", badge: key === "aeo & geo" ? "Most Popular" : "" };
  });
  const r = await db.from("page_sections").update({ data: { ...pricing.data, plans, yearlyMonthsFree: 2 } }).eq("id", pricing.id);
  console.log("home pricing:", r.error?.message ?? plans.map((p) => `${p.name} ${p.price}`).join(", "));
}

const team = secs.find((s) => s.type === "cta" && s.data.layout === "team");
if (team) {
  const meta = ((team.data.meta as { label: string; value: string }[]) ?? []).map((m) => (/response/i.test(m.label) ? { ...m, value: "1 day" } : m));
  const people = ((team.data.team as Record<string, unknown>[]) ?? []).map((m) => ({ ...m, replyTime: "" }));
  console.log("home team card:", (await db.from("page_sections").update({ data: { ...team.data, meta, team: people } }).eq("id", team.id)).error?.message ?? "one response time");
}
