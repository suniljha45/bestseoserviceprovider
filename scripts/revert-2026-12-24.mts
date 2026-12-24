/**
 * Undo of the 24 Dec 2026 content changes (idempotent):
 *  - branding colours back to the values that were live before (read from the live page)
 *  - hero stats bar back on the homepage
 *  - homepage stats section back to the old disabled simple-cards block
 *  - newsletter sections removed from the contact pages
 * Run: node --env-file=.env.local --import tsx scripts/revert-2026-12-24.mts
 */
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const OLD_BRANDING = { primary: "#1ea8aa", primaryDark: "#252727", accent: "#e19b84", accentHover: "#ff7a55", secondary: "#ffa800", dark: "#262d37" };
const HERO_STATS = [
  { value: "10+", label: "Years of experience" },
  { value: "500+", label: "Projects delivered" },
  { value: "1M+", label: "Keywords ranked" },
  { value: "95%", label: "Client retention" },
  { value: "24h", label: "Response time" },
];
const OLD_STATS = {
  title: "",
  items: [
    { value: "10+", label: "Years of experience" },
    { value: "500+", label: "Projects delivered" },
    { value: "1M+", label: "Keywords ranked" },
    { value: "95%", label: "Client retention" },
  ],
};

const br = await db.from("website_settings").upsert({ key: "branding", value: OLD_BRANDING, is_public: true }, { onConflict: "key" });
console.log("branding:", br.error?.message ?? "restored");

const { data: home } = await db.from("pages").select("id, draft").eq("slug", "").single();
const { data: secs } = await db.from("page_sections").select("id, type, data").eq("page_id", home!.id);
const hero = secs!.find((s) => s.type === "hero");
if (hero) console.log("hero stats bar:", (await db.from("page_sections").update({ data: { ...(hero.data as object), stats: HERO_STATS } }).eq("id", hero.id)).error?.message ?? "restored");
const stats = secs!.find((s) => s.type === "stats");
if (stats) console.log("stats section:", (await db.from("page_sections").update({ data: OLD_STATS, is_enabled: false, style: { background: "white" } }).eq("id", stats.id)).error?.message ?? "restored (disabled)");

type DraftSection = { type: string; is_enabled?: boolean; style?: object; data: Record<string, unknown> };
const draft = home!.draft as { sections?: DraftSection[] } | null;
if (draft?.sections) {
  for (const s of draft.sections) {
    if (s.type === "hero") s.data = { ...s.data, stats: HERO_STATS };
    if (s.type === "stats") Object.assign(s, { data: OLD_STATS, is_enabled: false, style: { background: "white" } });
  }
  console.log("home draft:", (await db.from("pages").update({ draft }).eq("id", home!.id)).error?.message ?? "restored");
}

const del = await db.from("page_sections").delete().eq("type", "newsletter").select("id");
console.log("newsletter sections:", del.error?.message ?? `${del.data?.length ?? 0} removed`);
for (const slug of ["contact", "free-consultation", "get-started"]) {
  const { data: p } = await db.from("pages").select("id, draft").eq("slug", slug).single();
  const d = p?.draft as { sections?: { type: string }[] } | null;
  if (d?.sections?.some((s) => s.type === "newsletter")) {
    d.sections = d.sections.filter((s) => s.type !== "newsletter");
    console.log(slug, "draft:", (await db.from("pages").update({ draft: d }).eq("id", p!.id)).error?.message ?? "cleaned");
  }
}
