/**
 * Removes the small "SEO · AEO · GEO" label above the homepage hero heading (hero eyebrow).
 * Run: node --env-file=.env.local --import tsx scripts/clear-hero-eyebrow.mts
 */
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const { data: home } = await db.from("pages").select("id").eq("slug", "").single();
const { data: hero } = await db.from("page_sections").select("id, data").eq("page_id", home!.id).eq("type", "hero").single();
const data = hero!.data as Record<string, unknown>;
console.log("before:", JSON.stringify(data.eyebrow));
const r = await db.from("page_sections").update({ data: { ...data, eyebrow: "" } }).eq("id", hero!.id);
console.log("hero eyebrow:", r.error?.message ?? "removed");
