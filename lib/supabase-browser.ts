import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Browser-side Supabase, used only for logging in. All data goes through our own API routes, which check
// the login token, so the tables stay locked to the public key.
// The child and the parent keep separate sessions, so both can be tried on one laptop.
export type Role = "child" | "parent";

const clients: Partial<Record<Role, SupabaseClient>> = {};

export function browserSupabase(role: Role): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/^["']|["']$/g, "");
  const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    ?.trim()
    .replace(/^["']|["']$/g, "");
  if (!url || !key) return null;
  clients[role] ??= createClient(new URL(url).origin, key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: `scamuraii-${role}` },
  });
  return clients[role]!;
}

/** fetch() with the signed-in user's token. Returns null when nobody is signed in. */
export async function authFetch(role: Role, path: string, init: RequestInit = {}): Promise<Response | null> {
  const supabase = browserSupabase(role);
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  const token = data.session?.access_token;
  if (!token) return null;
  return fetch(path, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
}
