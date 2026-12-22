// Server-only helper for OpenRouter. Tries models in order (best first) and returns the
// first reply that parses as JSON and passes the caller's check.

// Order checked on 22 Dec: the first three answered while the others were rate-limited upstream.
// Busy models fail fast (HTTP 429), so a long list costs little.
const DEFAULT_MODELS = [
  "nvidia/nemotron-3.5-super-vl:free",
  "recursive/flint-v1.1:free",
  "openrouter/free",
  "z-ai/glm-5.3:free",
  "google/gemma-4-31b-it:free",
  "prime-intellect/intellect-4:free",
  "google/gemma-4-26b-a4b-it:free",
];

const PER_MODEL_MS = 30_000;
const TOTAL_MS = 58_000;

export function models(): string[] {
  const fromEnv = process.env.AI_MODELS?.split(",").map((m) => m.trim()).filter(Boolean);
  return fromEnv?.length ? fromEnv : DEFAULT_MODELS;
}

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
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");

  const started = Date.now();
  const errors: string[] = [];

  for (const model of models()) {
    const left = TOTAL_MS - (Date.now() - started);
    if (left < 3_000) break;
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "X-Title": "Broke Till Friday",
        },
        body: JSON.stringify({
          model,
          messages,
          response_format: { type: "json_object" },
          temperature: 0.7,
          reasoning: { effort: "low", exclude: true },
        }),
        signal: AbortSignal.timeout(Math.min(PER_MODEL_MS, left)),
      });
      if (!res.ok) {
        errors.push(`${model}: HTTP ${res.status}`);
        continue;
      }
      const body = await res.json();
      const text: string = body?.choices?.[0]?.message?.content ?? "";
      return { data: check(parseJson(text)), model };
    } catch (err) {
      errors.push(`${model}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  throw new Error(`All models failed. ${errors.join("; ")}`);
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
