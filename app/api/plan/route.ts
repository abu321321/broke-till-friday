import { askJson } from "@/lib/ai";
import { BUCKETS, BUCKET_IDS, DAYS, fallbackPlan, finishPlan, readAllowance } from "@/lib/budget";
import type { BucketId, BudgetPlan } from "@/lib/types";

// Budget Planner agent: splits the player's monthly allowance into buckets.
// Body: { allowance?: number | string }. Empty or missing means the RM 400 demo.

const SYSTEM = `You are the Budget Planner in a game about international students in Penang, Malaysia.
The player gives their monthly allowance in RM. It is money AFTER rent is paid.
Split it into these buckets (ids): ${BUCKET_IDS.map((id) => `${id} (${BUCKETS[id].label})`).join(", ")}.
Rules:
- food, transport and fun are spent day by day over ${DAYS} days; the rest are set aside at the start.
- Keep the emergency fund (fund) at least 10% of the allowance; it pays for visa renewal, KMC hospital visits, a broken laptop.
- Use real Penang prices: a cheap meal is RM 6-10, a bus ride RM 1.40-2.70, a short Grab RM 8-15, a mamak teh tarik RM 2-3.
- If the allowance is very tight, say so honestly and cut fun and savings first, never the emergency fund below 10%.
- Amounts are whole ringgit and must add up exactly to the allowance.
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
  let body: { allowance?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    // An empty body is fine: it means the demo allowance.
  }

  let allowance: number;
  let isDemo: boolean;
  try {
    ({ allowance, isDemo } = readAllowance(body.allowance));
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }

  let plan: BudgetPlan;
  let warning: string | undefined;
  try {
    const { data, model } = await askJson(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: `Monthly allowance after rent: RM ${allowance}.` },
      ],
      checkPlan,
    );
    plan = finishPlan(allowance, isDemo, data.buckets, data.tips, "ai", model);
  } catch (err) {
    console.error("[plan] AI failed, using fallback:", (err as Error).message);
    plan = fallbackPlan(allowance, isDemo);
    warning = "The AI planner is busy, so this is our standard split. You can try again.";
  }

  return Response.json({ plan, warning });
}
