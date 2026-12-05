import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Server-only client using the secret key. Never import this from a client component. */
export function admin(): SupabaseClient {
  if (client) return client;
  const clean = (v?: string) => v?.trim().replace(/^["']|["']$/g, "");
  const rawUrl = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!rawUrl || !key) throw new Error("Supabase is not configured");
  // Use only the origin so a pasted trailing slash or "/rest/v1" path cannot break the client.
  client = createClient(new URL(rawUrl).origin, key, { auth: { persistSession: false } });
  return client;
}
