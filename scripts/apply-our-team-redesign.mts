/**
 * One-off content update (idempotent) for the redesigned /our-team page:
 *   hero text → Leadership cards → "How we work" values → "By the numbers" → dark CTA.
 * Only real information is used: the two team profiles, values and figures already stated on the site.
 * Run: node --env-file=.env.local --import tsx scripts/apply-our-team-redesign.mts
 */
import { createClient } from "@supabase/supabase-js";
import { OUR_TEAM_SECTIONS, OUR_TEAM_BANNER } from "../lib/content/seed/pages.ts";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const { data: page } = await db.from("pages").select("id").eq("slug", "our-team").single();
if (!page) throw new Error("/our-team page not found — run scripts/apply-our-team.mts first");
console.log("banner:", (await db.from("pages").update({ banner: OUR_TEAM_BANNER }).eq("id", page.id)).error?.message ?? "updated");

const { data: existing } = await db.from("page_sections").select("id, type, data").eq("page_id", page.id);
type Sec = (typeof OUR_TEAM_SECTIONS)[number];
const matches = (row: { type: string; data: Record<string, unknown> }, s: Sec) =>
  row.type === s.type && (s.type === "team_profiles" || String(row.data.title ?? "") === String((s.data as { title?: string }).title ?? ""));

for (const [i, s] of OUR_TEAM_SECTIONS.entries()) {
  const row = (existing ?? []).find((r) => matches(r as never, s));
  if (row) {
    // Keep admin edits to the team members (photos, LinkedIn); refresh only the heading.
    const data = s.type === "team_profiles" ? { ...(row.data as object), eyebrow: s.data.eyebrow, title: s.data.title, subtitle: s.data.subtitle } : s.data;
    const r = await db.from("page_sections").update({ data, style: s.style, sort_order: i + 1, is_enabled: true }).eq("id", row.id);
    console.log(`${s.type}:`, r.error?.message ?? "updated");
  } else {
    const r = await db.from("page_sections").insert({ page_id: page.id, type: s.type, data: s.data, style: s.style, is_enabled: true, sort_order: i + 1 });
    console.log(`${s.type}:`, r.error?.message ?? "added");
  }
}
