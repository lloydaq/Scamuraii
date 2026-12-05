/** The public address Hey Koala's servers can reach. Set APP_URL to override; otherwise use the request's own origin. */
export function appUrl(request: Request): string {
  const configured = process.env.APP_URL?.trim().replace(/^["']|["']$/g, "").replace(/\/$/, "");
  return configured || new URL(request.url).origin;
}
