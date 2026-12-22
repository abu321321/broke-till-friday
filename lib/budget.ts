import { allowanceLimits, DEFAULT_PLACE, formatMoney, type Place } from "./places";
import type { BucketId, BudgetBucket, BudgetPlan } from "./types";

export const DAYS = 30;
const MIN_FUND_SHARE = 0.1; // the emergency fund never drops below 10%

type BucketInfo = { label: string; daily: boolean; share: number; why: string };

// The order here is the order on screen. Shares are the fallback split and add up to 1.
export const BUCKETS: Record<BucketId, BucketInfo> = {
  food: { label: "Food", daily: true, share: 0.5, why: "Cook at home most days; eating out is the treat." },
  transport: { label: "Transport", daily: true, share: 0.1, why: "Public transport and walking first, taxis only when needed." },
  fun: { label: "Social & fun", daily: true, share: 0.05, why: "A small budget so saying yes doesn't break the month." },
  phone: { label: "Phone & data", daily: false, share: 0.05, why: "One prepaid plan, paid at the start of the month." },
  study: { label: "Study & printing", daily: false, share: 0.05, why: "Printing, books and project costs." },
  fund: { label: "Emergency fund", daily: false, share: 0.2, why: "For visa renewal, a hospital visit or a broken laptop." },
  savings: { label: "Savings", daily: false, share: 0.05, why: "Small, but it grows month after month." },
};

export const BUCKET_IDS = Object.keys(BUCKETS) as BucketId[];

/** Read the allowance the player typed. Empty or skipped means the place's demo student. */
export function readAllowance(input: unknown, place: Place = DEFAULT_PLACE): { allowance: number; isDemo: boolean } {
  const { min: MIN_ALLOWANCE, max: MAX_ALLOWANCE } = allowanceLimits(place);
  if (input === undefined || input === null || input === "") {
    return { allowance: place.demo, isDemo: true };
  }
  const n = typeof input === "number" ? input : Number(String(input).replace(/[^\d.]/g, ""));
  if (!Number.isFinite(n) || n < MIN_ALLOWANCE || n > MAX_ALLOWANCE) {
    throw new RangeError(`Allowance must be between ${formatMoney(MIN_ALLOWANCE, place)} and ${formatMoney(MAX_ALLOWANCE, place)}`);
  }
  return { allowance: Math.round(n), isDemo: false };
}

/** The split used when the AI is not available. Same rules as the AI plan. */
export function fallbackPlan(allowance: number, isDemo: boolean, place: Place = DEFAULT_PLACE): BudgetPlan {
  const raw = BUCKET_IDS.map((id) => ({ id, amount: allowance * BUCKETS[id].share, why: BUCKETS[id].why }));
  return finishPlan(allowance, isDemo, raw, [
    "Spend from the daily budget only; the emergency fund is not for food.",
    "If a day goes over budget, take it back from the next two days.",
    "Any money left on day 30 goes into savings.",
  ], "fallback", undefined, place);
}

/**
 * Turn rough amounts (from the AI or the fallback) into a valid plan:
 * every bucket present, whole ringgit, the emergency fund at least 10%,
 * and the total exactly equal to the allowance.
 */
export function finishPlan(
  allowance: number,
  isDemo: boolean,
  raw: { id: BucketId; amount: number; why?: string }[],
  reasons: string[],
  source: BudgetPlan["source"],
  model?: string,
  place: Place = DEFAULT_PLACE,
): BudgetPlan {
  const amounts = new Map<BucketId, number>();
  const whys = new Map<BucketId, string>();
  for (const r of raw) {
    if (!BUCKETS[r.id] || !Number.isFinite(r.amount) || r.amount < 0) continue;
    amounts.set(r.id, (amounts.get(r.id) ?? 0) + r.amount);
    if (r.why?.trim()) whys.set(r.id, r.why.trim().slice(0, 140));
  }
  for (const id of BUCKET_IDS) if (!amounts.has(id)) amounts.set(id, allowance * BUCKETS[id].share);

  // Keep the emergency fund at least 10%, then scale the rest to fit the allowance.
  const fund = Math.max(amounts.get("fund")!, allowance * MIN_FUND_SHARE);
  const others = BUCKET_IDS.filter((id) => id !== "fund");
  const othersTotal = others.reduce((s, id) => s + amounts.get(id)!, 0);
  const scale = othersTotal > 0 ? (allowance - fund) / othersTotal : 0;
  amounts.set("fund", fund);
  for (const id of others) amounts.set(id, amounts.get(id)! * scale);

  // Round to whole ringgit and put the rounding difference into food.
  const buckets: BudgetBucket[] = BUCKET_IDS.map((id) => ({
    id,
    label: BUCKETS[id].label,
    amount: Math.floor(amounts.get(id)!),
    daily: BUCKETS[id].daily,
    why: whys.get(id) ?? BUCKETS[id].why,
  }));
  const diff = allowance - buckets.reduce((s, b) => s + b.amount, 0);
  buckets.find((b) => b.id === "food")!.amount += diff;

  const dailyTotal = buckets.filter((b) => b.daily).reduce((s, b) => s + b.amount, 0);
  const cleanReasons = reasons.map((r) => r.trim()).filter(Boolean).slice(0, 4);

  return {
    allowance,
    place: place.id,
    currency: place.currency,
    isDemo,
    buckets,
    dailyBudget: Math.round((dailyTotal / DAYS) * 100) / 100,
    fundTarget: buckets.find((b) => b.id === "fund")!.amount,
    savings: buckets.find((b) => b.id === "savings")!.amount,
    reasons: cleanReasons.length ? cleanReasons : ["Spend from the daily budget only."],
    source,
    model,
  };
}
