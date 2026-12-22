// Server-only AI client. Tries providers and models in order (fastest, most reliable first)
// and returns the first reply that parses as JSON and passes the caller's check.
//
// 1. Google Gemini (GEMINI_API_KEY): free tier, answers in 1-3 s.
// 2. OpenRouter free models (OPENROUTER_API_KEY): backup; often busy (HTTP 429) on busy days.

type Provider = {
  name: string;
  url: string;
  key: string | undefined;
  models: string[];
  extra?: Record<string, unknown>; // provider-specific request fields
};

const list = (env: string | undefined, fallback: string[]) => {
  const fromEnv = env?.split(",").map((m) => m.trim()).filter(Boolean);
  return fromEnv?.length ? fromEnv : fallback;
};

function providers(): Provider[] {
  return [
    {
      name: "gemini",
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      key: process.env.GEMINI_API_KEY,
      models: list(process.env.GEMINI_MODELS, ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-flash-latest"]),
      extra: { reasoning_effort: "none" },
    },
    {
      name: "openrouter",
      url: "https://openrouter.ai/api/v1/chat/completions",
      key: process.env.OPENROUTER_API_KEY,
      // Busy models fail fast (HTTP 429), so a long list costs little.
      models: list(process.env.AI_MODELS, [
        "nvidia/nemotron-3.5-super-vl:free",
        "recursive/flint-v1.1:free",
        "openrouter/free",
        "z-ai/glm-5.3:free",
        "google/gemma-4-31b-it:free",
        "prime-intellect/intellect-4:free",
        "google/gemma-4-26b-a4b-it:free",
      ]),
      extra: { reasoning: { effort: "low", exclude: true } },
    },
  ].filter((p) => p.key);
}

const PER_MODEL_MS = 30_000;
const TOTAL_MS = 58_000;

export type AiMessage = { role: "system" | "user" | "assistant"; content: string };

export type AiResult<T> = { data: T; model: string };

/**
 * Ask the models for JSON. `check` turns the parsed JSON into T or throws if the shape is wrong.
 * Throws when no key is set or every model failed.
 */
export async function askJson<T>(
  messages: AiMessage[],
  check: (raw: unknown) => T,
): Promise<AiResult<T>> {
  const all = providers();
  if (!all.length) throw new Error("No AI key is set (GEMINI_API_KEY or OPENROUTER_API_KEY)");

  const started = Date.now();
  const errors: string[] = [];

  for (const p of all) {
    for (const model of p.models) {
      const left = TOTAL_MS - (Date.now() - started);
      if (left < 3_000) throw new Error(`Out of time. ${errors.join("; ")}`);
      const send = (extra: Record<string, unknown> | undefined) =>
        fetch(p.url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${p.key}`,
            "Content-Type": "application/json",
            "X-Title": "Broke Till Friday",
          },
          body: JSON.stringify({ model, messages, response_format: { type: "json_object" }, temperature: 0.7, ...extra }),
          signal: AbortSignal.timeout(Math.min(PER_MODEL_MS, left)),
        });
      try {
        let res = await send(p.extra);
        // Some models reject the optional fields; try once more without them.
        if (res.status === 400 && p.extra) res = await send(undefined);
        if (!res.ok) {
          errors.push(`${p.name}/${model}: HTTP ${res.status}`);
          continue;
        }
        const body = await res.json();
        const text: string = body?.choices?.[0]?.message?.content ?? "";
        return { data: check(parseJson(text)), model: `${p.name}/${model}` };
      } catch (err) {
        errors.push(`${p.name}/${model}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }
  throw new Error(`All models failed. ${errors.join("; ")}`);
}

/** Shorten AI text to `max` characters without cutting a word: whole sentences if possible, else "…". */
export function fitText(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  const ends = [...t.matchAll(/[.!?]["')]*(?=\s)/g)].map((m) => m.index + m[0].length).filter((end) => end <= max);
  const end = ends.at(-1) ?? 0;
  if (end >= max * 0.4) return t.slice(0, end);
  const head = t.slice(0, max);
  return `${head.slice(0, head.lastIndexOf(" ")).replace(/[\s,;:.(–-]+$/, "")}…`;
}

/** Parse JSON even when the model wraps it in ``` fences or adds text around it. */
export function parseJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("Reply was not JSON");
  }
}
