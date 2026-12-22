import { askJson } from "@/lib/ai";
import { formatMoney, placeById, type Place } from "@/lib/places";

// AI Coach: reviews the whole month at the end of a run and turns it into real-life advice.
// Body: the run summary and its log. Reply: CoachReport (from the AI, or a rule-based fallback).

export const maxDuration = 60;

export type CoachReport = {
  verdict: string; // one or two sentences
  wins: string[]; // what the player did well
  mistakes: string[]; // the choices that cost the most
  tips: string[]; // advice for a real month in the player's city
  source: "ai" | "fallback";
  model?: string;
};

type Run = {
  place: Place;
  status: string;
  day: number;
  money: number;
  fund: number;
  savings: number;
  stress: number;
  energy: number;
  allowance: number;
  dailyBudget: number;
  spent: number;
  picks: number[]; // morning choices: cheapest, middle, easiest
  log: string[];
};

const SYSTEM = `You are the Coach in "Broke Till Friday", a game about surviving a month as an international
student abroad on a fixed allowance, with daily costs and sudden shocks (visa renewal, a hospital visit, a broken laptop).
The city and currency are given below.
Read the player's month and review it like a kind but honest friend who is good with money.
Be specific: quote their actual choices and numbers from the log. Then give advice that works in REAL life in that city,
about both daily spending and keeping an emergency fund for the next surprise.
Reply with JSON only:
{"verdict":"1-2 sentences","wins":["2-3 items"],"mistakes":["1-3 items"],"tips":["3 concrete real-life tips"]}`;

const num = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

function readRun(raw: unknown): Run {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    place: placeById(r.place),
    status: ["won", "broke", "burnout"].includes(String(r.status)) ? String(r.status) : "won",
    day: num(r.day, 30),
    money: num(r.money),
    fund: num(r.fund),
    savings: num(r.savings),
    stress: num(r.stress),
    energy: num(r.energy),
    allowance: num(r.allowance, 400),
    dailyBudget: num(r.dailyBudget, 10),
    spent: num(r.spent),
    picks: [0, 1, 2].map((i) => Math.max(0, Math.min(30, num(Array.isArray(r.picks) ? r.picks[i] : 0)))),
    log: Array.isArray(r.log) ? r.log.filter((x): x is string => typeof x === "string").slice(0, 80).map((x) => x.slice(0, 140)) : [],
  };
}

const list = (v: unknown, max: number) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().slice(0, 220)).slice(0, max) : [];

function checkReport(raw: unknown) {
  const r = raw as Record<string, unknown>;
  if (typeof r?.verdict !== "string" || !r.verdict.trim()) throw new Error("verdict missing");
  const report = { verdict: r.verdict.trim().slice(0, 300), wins: list(r.wins, 3), mistakes: list(r.mistakes, 3), tips: list(r.tips, 3) };
  if (!report.tips.length) throw new Error("tips missing");
  return report;
}

/** Rule-based review, used when the AI is busy. */
function fallback(run: Run): CoachReport {
  const count = (re: RegExp) => run.log.filter((l) => re.test(l)).length;
  const [cheap, , easy] = run.picks;
  const m = (n: number) => formatMoney(n, run.place);
  const fromFund = count(/taken from the emergency fund/);
  const verdict =
    run.status === "won"
      ? `You reached payday with ${m(Math.max(0, run.money + run.fund))} left out of ${m(run.allowance)}.`
      : run.status === "broke"
        ? `You ran out of money on day ${run.day}.`
        : `Stress beat you on day ${run.day}, not money.`;
  return {
    verdict,
    wins: [cheap ? `You took the cheapest option on ${cheap} ${cheap === 1 ? "day" : "days"}; small daily savings add up.` : "You kept going when the money got tight."],
    mistakes: [
      easy > 3 ? `You paid for the easy option on ${easy} days. That adds up fast on a student budget.` : "",
      fromFund ? `Your wallet ran dry ${fromFund} time(s) and the emergency fund paid for daily costs.` : "",
    ].filter(Boolean),
    tips: [
      "Put the emergency fund in a separate account on payday, before you spend anything.",
      "Cook in batches twice a week; eating out is the treat, not the plan.",
      "Ask about instalments for big fees (visa, repairs) before you pay them in one go.",
    ],
    source: "fallback",
  };
}

export async function POST(req: Request) {
  const run = readRun(await req.json().catch(() => ({})));
  const m = (n: number) => formatMoney(n, run.place);
  const summary = [
    `City: ${run.place.city}, ${run.place.country}. Currency: ${run.place.currency}. Local life: ${run.place.hint}`,
    `Result: ${run.status} on day ${run.day} of 30. Allowance ${m(run.allowance)} after rent, plan ${m(run.dailyBudget)}/day.`,
    `End: wallet ${m(run.money)}, emergency fund ${m(run.fund)}, savings ${m(run.savings)}, spent ${m(run.spent)}, stress ${Math.round(run.stress)}, energy ${Math.round(run.energy)}.`,
    `Daily choices: cheapest ${run.picks[0]} times, middle ${run.picks[1]}, easiest and most expensive ${run.picks[2]}.`,
    `Month log (newest first):\n${run.log.join("\n")}`,
  ].join("\n");
  try {
    const { data, model } = await askJson(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: summary },
      ],
      checkReport,
    );
    return Response.json({ ...data, source: "ai", model } satisfies CoachReport);
  } catch (err) {
    console.error("[coach] AI failed:", (err as Error).message);
    return Response.json(fallback(run));
  }
}
