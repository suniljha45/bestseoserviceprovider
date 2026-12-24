/**
 * One-off content update (idempotent) for the DESIGN.md rollout:
 *  1. Branding colours → DESIGN.md palette (the admin branding setting overrides the CSS defaults).
 *  2. Homepage: removes the stats bar over the hero video and turns the stats section under the hero
 *     into the "report" layout (sample figures, editable in Admin → Pages → Home).
 * Run: node --env-file=.env.local --import tsx scripts/apply-design-system.mts
 */
import { createClient } from "@supabase/supabase-js";
import { STATS_REPORT_DATA } from "../lib/content/seed/pages.ts";
import { seedSettings } from "../lib/content/seed/settings.ts";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const br = await db.from("website_settings").upsert({ key: "branding", value: seedSettings.branding }, { onConflict: "key" });
console.log("branding:", br.error?.message ?? "updated");

const { data: home } = await db.from("pages").select("id, draft").eq("slug", "").single();
const { data: secs } = await db.from("page_sections").select("id, type, sort_order, data, is_enabled").eq("page_id", home!.id).order("sort_order");
const hero = secs!.find((s) => s.type === "hero");
if (hero && (hero.data as { stats?: unknown[] }).stats?.length) {
  const u = await db.from("page_sections").update({ data: { ...(hero.data as object), stats: [] } }).eq("id", hero.id);
  console.log("hero stats bar:", u.error?.message ?? "removed");
} else console.log("hero stats bar: already empty");

const stats = secs!.find((s) => s.type === "stats");
if (stats && (stats.data as { layout?: string }).layout === "report") console.log("stats report: already there");
else if (stats) {
  const u = await db.from("page_sections").update({ data: STATS_REPORT_DATA, is_enabled: true, style: { background: "surface" } }).eq("id", stats.id);
  console.log("stats report:", u.error?.message ?? "enabled under the hero");
} else {
  const after = hero?.sort_order ?? 0;
  for (const s of [...secs!].reverse()) if (s.sort_order > after) await db.from("page_sections").update({ sort_order: s.sort_order + 1 }).eq("id", s.id);
  const ins = await db.from("page_sections").insert({ page_id: home!.id, type: "stats", data: STATS_REPORT_DATA, style: { background: "surface" }, is_enabled: true, sort_order: after + 1 });
  console.log("stats report:", ins.error?.message ?? "added under the hero");
}

// Keep an unpublished draft in step so the next Publish doesn't bring the old version back.
type DraftSection = { type: string; is_enabled?: boolean; style?: object; data: Record<string, unknown> };
const draft = home!.draft as { sections?: DraftSection[] } | null;
if (draft?.sections) {
  for (const s of draft.sections) {
    if (s.type === "hero") s.data = { ...s.data, stats: [] };
    if (s.type === "stats" && s.data.layout !== "report") Object.assign(s, { data: STATS_REPORT_DATA, is_enabled: true, style: { background: "surface" } });
  }
  console.log("draft:", (await db.from("pages").update({ draft }).eq("id", home!.id)).error?.message ?? "updated");
}
