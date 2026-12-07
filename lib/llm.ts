type Opts = { maxTokens?: number; fastest?: boolean; noThinking?: boolean };

/**
 * Which AI service writes scripts and talk turns. Both speak the same OpenAI-style chat API.
 * - `openrouter` (default): `OPENROUTER_API_KEY`, model `OPENROUTER_MODEL` (default Claude Haiku 5.5).
 * - `gemini`: Google AI Studio's free tier, `GEMINI_API_KEY`, model `GEMINI_MODEL`.
 * Set `AI_PROVIDER` to switch. The ForgeX OpenRouter key stopped working on 6 December 2026.
 */
type Provider = { name: string; baseUrl: string; key: string | undefined; model: string; openrouter: boolean };

const clean = (v: string | undefined) => v?.trim().replace(/^["']|["']$/g, "") || undefined;

function provider(): Provider {
  if (clean(process.env.AI_PROVIDER)?.toLowerCase() === "gemini") {
    return {
      name: "Gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      key: clean(process.env.GEMINI_API_KEY),
      model: clean(process.env.GEMINI_MODEL) || "gemini-3.8-flash",
      openrouter: false,
    };
  }
  return {
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    key: clean(process.env.OPENROUTER_API_KEY),
    model: clean(process.env.OPENROUTER_MODEL) || "anthropic/claude-haiku-5.5",
    openrouter: true,
  };
}

// The AI service occasionally stalls a request for a minute or more; give up early and let the caller retry.
const WHOLE_REPLY_MS = 45_000; // scripts and reports
const FIRST_WORDS_MS = 8_000; // conversation turns: the first words normally arrive in 1 to 3 s

/**
 * `maxTokens` caps the reply: short replies come back faster. `fastest` asks OpenRouter to route to the
 * lowest-latency provider of the model, for turns of a live conversation. `noThinking` turns off the model's
 * hidden thinking step, which cost about 1 to 1.5 s before the first word of each conversation turn.
 */
async function request(system: string, user: string, opts: Opts, stream: boolean, signal: AbortSignal): Promise<Response> {
  const p = provider();
  if (!p.key) throw new Error(`No API key set for ${p.name}`);

  const res = await fetch(`${p.baseUrl}/chat/completions`, {
    method: "POST",
    signal,
    headers: { Authorization: `Bearer ${p.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: p.model,
      response_format: { type: "json_object" },
      temperature: 0.8,
      ...(stream ? { stream: true } : {}),
      ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
      // Routing and thinking switches are OpenRouter's own fields; other services reject them.
      ...(p.openrouter && opts.fastest ? { provider: { sort: "latency" } } : {}),
      ...(p.openrouter && opts.noThinking ? { reasoning: { enabled: false } } : {}),
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`${p.name} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

// Models sometimes wrap JSON in code fences despite json_object mode.
const parse = (content: string): unknown => JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, ""));

export async function chatJson(system: string, user: string, opts: Opts = {}): Promise<unknown> {
  const signal = AbortSignal.timeout(WHOLE_REPLY_MS);
  const res = await request(system, user, opts, false, signal);
  return parse((await res.json()).choices?.[0]?.message?.content ?? "");
}

/**
 * Like `chatJson`, but streams: `onText` gets the reply written so far after every new piece, so a caller
 * can act on the start of the reply (for example, voice its first sentence) before the model has finished.
 * Resolves with the parsed JSON, or rejects if the finished reply is not valid JSON.
 */
export async function chatJsonStream(
  system: string,
  user: string,
  opts: Opts,
  onText: (soFar: string) => void,
): Promise<unknown> {
  // Abort if the first words are slow to come (a stalled request), or if the whole reply takes too long.
  const stalled = new AbortController();
  const firstWords = setTimeout(() => stalled.abort(new Error("The AI reply stalled")), FIRST_WORDS_MS);
  const signal = AbortSignal.any([stalled.signal, AbortSignal.timeout(WHOLE_REPLY_MS)]);
  try {
    return await readStream(await request(system, user, opts, true, signal), () => clearTimeout(firstWords), onText);
  } finally {
    clearTimeout(firstWords);
  }
}

async function readStream(res: Response, onFirstWords: () => void, onText: (soFar: string) => void): Promise<unknown> {
  if (!res.body) throw new Error("The AI service returned no stream");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let content = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    pending += decoder.decode(value, { stream: true });
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ") || line.trim() === "data: [DONE]") continue; // ": OPENROUTER PROCESSING" keep-alives too
      const piece = JSON.parse(line.slice(6)).choices?.[0]?.delta?.content;
      if (typeof piece === "string" && piece) {
        if (!content) onFirstWords();
        content += piece;
        onText(content);
      }
    }
  }
  return parse(content);
}
