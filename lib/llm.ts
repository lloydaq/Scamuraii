const BASE_URL = "https://openrouter.ai/api/v1";

/**
 * `maxTokens` caps the reply: short replies come back faster. `fastest` asks OpenRouter to route to the
 * lowest-latency provider of the model, for turns of a live conversation.
 */
export async function chatJson(
  system: string,
  user: string,
  opts: { maxTokens?: number; fastest?: boolean } = {},
): Promise<unknown> {
  const key = process.env.OPENROUTER_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");

  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || "anthropic/claude-haiku-5.5",
      response_format: { type: "json_object" },
      temperature: 0.8,
      ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
      ...(opts.fastest ? { provider: { sort: "latency" } } : {}),
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${(await res.text()).slice(0, 300)}`);

  const content: string = (await res.json()).choices?.[0]?.message?.content ?? "";
  // Models sometimes wrap JSON in code fences despite json_object mode.
  return JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, ""));
}
