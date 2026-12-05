// Best-effort sliding-window limiter, kept in memory per server instance.
// Serverless instances do not share memory, so this caps abuse from one client on one instance;
// it is not a hard global budget guard.
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

function clientIp(request: Request): string {
  // Vercel sets x-forwarded-for; its first entry is the client address.
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** Returns a 429 response when `request` exceeds `max` calls per window for `bucket`, otherwise null. */
export function rateLimit(request: Request, bucket: string, max: number): Response | null {
  const now = Date.now();
  const key = `${bucket}:${clientIp(request)}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);

  if (recent.length >= max) {
    hits.set(key, recent);
    const retryAfter = Math.ceil((recent[0] + WINDOW_MS - now) / 1000);
    return Response.json(
      { error: "Too many requests. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  recent.push(now);
  hits.set(key, recent);

  // Keep memory bounded: drop clients with no recent activity.
  if (hits.size > 2000) {
    for (const [k, times] of hits) {
      if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }
  return null;
}
