/**
 * One-off content update (idempotent): creates the /our-team page with the team profile cards
 * and adds "Our Team" to the header menu under Who We Are → Company (after About Us).
 * Needs migration 20261230000009_team_profiles_section.sql first.
 * Run: node --env-file=.env.local --import tsx scripts/apply-our-team.mts
 */
import { createClient } from "@supabase/supabase-js";
import { TEAM_PROFILES_DATA } from "../lib/content/seed/pages.ts";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

/* ---------- page ---------- */
let { data: page } = await db.from("pages").select("id").eq("slug", "our-team").maybeSingle();
if (!page) {
  const ins = await db
    .from("pages")
    .insert({
      title: "Our Team",
      slug: "our-team",
      template: "default",
      status: "published",
      is_enabled: true,
      robots: "index",
      sort_order: 20,
      published_at: new Date().toISOString(),
      banner: { title: "Meet *Our Team*", description: "The SEO specialists behind every strategy, audit and monthly report." },
      meta_title: "Our Team — SEO Experts",
      meta_description: "Meet Sunil Kumar Jha and Charles Philip, the SEO experts leading strategy, technical SEO and organic growth for our clients.",
    })
    .select("id")
    .single();
  if (ins.error) throw new Error(`page: ${ins.error.message}`);
  page = ins.data;
  console.log("page /our-team: created");
} else console.log("page /our-team: already exists");

const { data: secs } = await db.from("page_sections").select("type").eq("page_id", page!.id);
if (!(secs ?? []).some((s) => s.type === "team_profiles")) {
  const r = await db.from("page_sections").insert({ page_id: page!.id, type: "team_profiles", data: TEAM_PROFILES_DATA, style: { background: "white" }, is_enabled: true, sort_order: 1 });
  console.log("team section:", r.error?.message ?? "added");
} else console.log("team section: already there");

/* ---------- header menu ---------- */
type Item = { label: string; url: string; description?: string; children?: Item[] };
const { data: menu } = await db.from("navigation_menus").select("items").eq("location", "header").maybeSingle();
const items = (menu?.items ?? []) as Item[];
const hasLink = JSON.stringify(items).includes('"/our-team"');
if (!hasLink) {
  const who = items.find((i) => /who we are/i.test(i.label));
  const group = who?.children?.find((g) => g.children?.some((c) => c.url === "/about")) ?? who?.children?.[0];
  if (group?.children) {
    const at = group.children.findIndex((c) => c.url === "/about");
    group.children.splice(at >= 0 ? at + 1 : group.children.length, 0, { label: "Our Team", url: "/our-team", description: "The people behind your growth" });
    const r = await db.from("navigation_menus").update({ items }).eq("location", "header");
    console.log("menu:", r.error?.message ?? "Our Team added under Who We Are");
  } else console.log("menu: Who We Are group not found — add /our-team from Admin → Navigation");
} else console.log("menu: already links to /our-team");
