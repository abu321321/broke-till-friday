import { askJson } from "@/lib/ai";

// AI Coach: reviews the whole month at the end of a run and turns it into real-life advice.
// Body: the run summary and its log. Reply: CoachReport (from the AI, or a rule-based fallback).

export const maxDuration = 60;

export type CoachReport = {
  verdict: string; // one or two sentences
  wins: string[]; // what the player did well
  mistakes: string[]; // the choices that cost the most
  tips: string[]; // advice for a real month in Penang
  source: "ai" | "fallback";
  model?: string;
};

type Run = {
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
  log: string[];
};

const SYSTEM = `You are the Coach in "Broke Till Friday", a game about surviving a month as an international
student in Penang on a fixed allowance, with daily costs and sudden shocks (visa renewal, KMC hospital visit, broken laptop).
Read the player's month and review it like a kind but honest friend who is good with money.
Be specific: quote their actual choices and numbers from the log. Then give advice that works in REAL life in Penang,
about both daily spending and keeping an emergency fund for the next surprise.
Reply with JSON only:
{"verdict":"1-2 sentences","wins":["2-3 items"],"mistakes":["1-3 items"],"tips":["3 concrete real-life tips"]}`;

const num = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

function readRun(raw: unknown): Run {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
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
  const cooked = count(/^Cook at home/);
  const grab = count(/^Order Grab Food/);
  const fromFund = count(/taken from the emergency fund/);
  const verdict =
    run.status === "won"
      ? `You reached payday with RM ${Math.max(0, run.money + run.fund).toFixed(0)} left out of RM ${run.allowance}.`
      : run.status === "broke"
        ? `You ran out of money on day ${run.day}.`
        : `Stress beat you on day ${run.day}, not money.`;
  return {
    verdict,
    wins: [cooked ? `You cooked at home ${cooked} times; that is the biggest saving a student has.` : "You kept going when the money got tight."],
    mistakes: [
      grab > 3 ? `Grab Food ${grab} times adds up fast on a student budget.` : "",
      fromFund ? `Your wallet ran dry ${fromFund} time(s) and the emergency fund paid for daily costs.` : "",
    ].filter(Boolean),
    tips: [
      "Put the emergency fund in a separate account on payday, before you spend anything.",
      "Cook in batches twice a week; mamak is the treat, not the plan.",
      "Ask about instalments for big fees (visa, repairs) before you pay them in one go.",
    ],
    source: "fallback",
  };
}

export async function POST(req: Request) {
  const run = readRun(await req.json().catch(() => ({})));
  const summary = [
    `Result: ${run.status} on day ${run.day} of 30. Allowance RM ${run.allowance} after rent, plan RM ${run.dailyBudget}/day.`,
    `End: wallet RM ${run.money.toFixed(2)}, emergency fund RM ${run.fund.toFixed(2)}, savings RM ${run.savings}, spent RM ${run.spent.toFixed(2)}, stress ${Math.round(run.stress)}, energy ${Math.round(run.energy)}.`,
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
