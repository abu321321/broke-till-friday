import { askJson } from "@/lib/ai";
import { formatMoney, placeById } from "@/lib/places";
import { BUCKETS, BUCKET_IDS, DAYS, fallbackPlan, finishPlan, readAllowance } from "@/lib/budget";
import type { BucketId, BudgetPlan } from "@/lib/types";

// Budget Planner agent: splits the player's monthly allowance into buckets.
// Body: { allowance?: number | string, place?: string }. Empty allowance means the place's demo student.

const SYSTEM = `You are the Budget Planner in a game about international students living abroad.
The player gives their monthly allowance in their local currency (named below). It is money AFTER rent is paid.
Split it into these buckets (ids): ${BUCKET_IDS.map((id) => `${id} (${BUCKETS[id].label})`).join(", ")}.
Rules:
- food, transport and fun are spent day by day over ${DAYS} days; the rest are set aside at the start.
- Keep the emergency fund (fund) at least 10% of the allowance; it pays for visa renewal, a hospital visit, a broken laptop.
- Use real local student prices for the city named below, and name local places, foods and apps in the reasons and tips.
- If the allowance is very tight, say so honestly and cut fun and savings first, never the emergency fund below 10%.
- Amounts are whole units of the local currency and must add up exactly to the allowance.
Reply with JSON only, in this shape:
{"buckets":[{"id":"food","amount":200,"why":"one short sentence"}, ...],
 "tips":["2 to 4 short, concrete tips for this exact allowance"]}`;

type RawPlan = { buckets: { id: BucketId; amount: number; why?: string }[]; tips: string[] };

function checkPlan(raw: unknown): RawPlan {
  const r = raw as { buckets?: unknown; tips?: unknown };
  if (!r || !Array.isArray(r.buckets)) throw new Error("buckets missing");
  const buckets = r.buckets
    .map((b) => b as { id?: unknown; amount?: unknown; why?: unknown })
    .filter((b) => typeof b.id === "string" && (BUCKET_IDS as string[]).includes(b.id))
    .map((b) => ({ id: b.id as BucketId, amount: Number(b.amount), why: typeof b.why === "string" ? b.why : undefined }))
    .filter((b) => Number.isFinite(b.amount) && b.amount >= 0);
  if (buckets.length < 5) throw new Error("too few valid buckets");
  const tips = Array.isArray(r.tips) ? r.tips.filter((t): t is string => typeof t === "string") : [];
  return { buckets, tips };
}

export const maxDuration = 60;

export async function POST(req: Request) {
  let body: { allowance?: unknown; place?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    // An empty body is fine: it means the demo allowance.
  }

  const place = placeById(body.place);
  let allowance: number;
  let isDemo: boolean;
  try {
    ({ allowance, isDemo } = readAllowance(body.allowance, place));
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }

  let plan: BudgetPlan;
  let warning: string | undefined;
  try {
    const { data, model } = await askJson(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: `City: ${place.city}, ${place.country}. Currency: ${place.currency}. Local life: ${place.hint}\nMonthly allowance after rent: ${formatMoney(allowance, place)} (${allowance} ${place.currency}).` },
      ],
      checkPlan,
    );
    plan = finishPlan(allowance, isDemo, data.buckets, data.tips, "ai", model, place);
  } catch (err) {
    console.error("[plan] AI failed, using fallback:", (err as Error).message);
    plan = fallbackPlan(allowance, isDemo, place);
    warning = "The AI planner is busy, so this is our standard split. You can try again.";
  }

  return Response.json({ plan, warning });
}
