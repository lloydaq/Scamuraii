import { admin } from "./supabase";

export type AuthUser = { id: string; isAnonymous: boolean };

/**
 * The signed-in user behind a request, from the Supabase access token in the Authorization header.
 * Children sign in with email and password; a parent's phone is an anonymous user linked once.
 */
export async function requireUser(request: Request): Promise<AuthUser | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, isAnonymous: Boolean(data.user.is_anonymous) };
}

export const unauthorized = () => Response.json({ error: "Please log in again." }, { status: 401 });
