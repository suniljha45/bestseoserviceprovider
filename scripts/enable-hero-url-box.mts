/**
 * Turns the homepage hero "check your website" box back on (shown under the WhatsApp / Call buttons).
 * Run: node --env-file=.env.local --import tsx scripts/enable-hero-url-box.mts
 */
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const { data: home } = await db.from("pages").select("id").eq("slug", "").single();
const { data: hero } = await db.from("page_sections").select("id, data").eq("page_id", home!.id).eq("type", "hero").single();
const data = hero!.data as { urlForm?: Record<string, unknown> };
const r = await db.from("page_sections").update({ data: { ...data, urlForm: { ...data.urlForm, enabled: true } } }).eq("id", hero!.id);
console.log("hero website box:", r.error?.message ?? "enabled", JSON.stringify({ ...data.urlForm, enabled: true }));
