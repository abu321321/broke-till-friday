import { askJson, fitText, type AiMessage } from "@/lib/ai";
import { shockCost, shockInfo, simulatePlan, type Game, type ShockId } from "@/lib/engine";
import { formatMoney } from "@/lib/places";
import { describe, placeOf, readSnapshot, type Snapshot } from "@/lib/snapshot";
import type { Choice } from "@/lib/types";

// AI Crisis Advisor: when a shock hits (visa renewal, hospital, broken laptop), proposes recovery plans
// built from the player's real numbers. Every plan is run through simulate_plan (the game's own
// month simulator); if none survives, the advisor gets the results and revises once.
// Body: { state: Snapshot, shock: ShockId }. Reply: { plans: Choice[], rounds, model }.

export const maxDuration = 60;

const SHOCKS: ShockId[] = ["visa", "kmc", "laptop", "sick"];

const SYSTEM = `You are the Crisis Advisor in "Broke Till Friday", a game about an international student abroad (city and currency below).
A sudden cost just hit. Propose exactly 3 different, realistic recovery plans for THIS student's numbers.
Levers you can combine in each plan (all amounts in the local currency, whole numbers):
- fromFund: pay from the emergency fund (at most what the fund holds)
- fromWallet: pay from this month's wallet (the student must still eat until day 30)
- defer: pay part later as an instalment (at most 60% of the cost), with deferDay (5 or more days from now, at most day 29); some offices and repair shops allow this, clinics rarely
- extraIncome: extra money earned now (tutoring, café shifts, selling something); costs energy: energyCost >= extraIncome / 3
- stress: how stressful the plan feels (-5..+20)
fromFund + fromWallet + defer must equal the full cost. The numbers must match what the steps say.
The next allowance only arrives after day 30, so never say money comes "when the allowance arrives".
The game will run simulate_plan on every plan: it checks the student can still reach day 30 cooking at home every day.
Give each plan a short title and 2 concrete steps, specific to the student's city (second person).
Each step is one complete sentence of at most 15 words.
Reply with JSON only:
{"plans":[{"title":"...","steps":["...","..."],"fromFund":0,"fromWallet":0,"defer":0,"deferDay":0,"extraIncome":0,"energyCost":0,"stress":0}]}`;

type Plan = { choice: Choice; survives: boolean; margin: number };

function asGame(s: Snapshot): Game {
  return { ...s, debts: s.debts.map((d) => ({ ...d, label: "instalment" })) } as unknown as Game;
}

function checkPlans(s: Snapshot, cost: number) {
  return (raw: unknown): Plan[] => {
    const plans = (raw as { plans?: unknown })?.plans;
    if (!Array.isArray(plans)) throw new Error("plans missing");
    const g = asGame(s);
    const out: Plan[] = [];
    for (const p of plans.slice(0, 4)) {
      const x = p as Record<string, unknown>;
      if (typeof x.title !== "string") continue;
      const n = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
      // Make the numbers add up and stay possible, whatever the model wrote.
      const fromFund = Math.min(n(x.fromFund), Math.floor(s.fund), cost);
      const deferAllowed = Math.round(cost * 0.6);
      const defer = Math.min(n(x.defer), deferAllowed, cost - fromFund);
      const fromWallet = cost - fromFund - defer;
      const extraIncome = Math.min(n(x.extraIncome), Math.round(cost * 0.8));
      const energyCost = Math.min(45, Math.max(n(x.energyCost), Math.ceil(extraIncome / 3)));
      const stress = Math.max(-5, Math.min(20, Math.round(Number(x.stress) || 0)));
      const deferDay = Math.max(s.day + 5, Math.min(29, n(x.deferDay) || 28));
      const effects: Choice["effects"] = {};
      if (fromFund) effects.fund = -fromFund;
      if (extraIncome - fromWallet) effects.money = extraIncome - fromWallet;
      if (energyCost) effects.energy = -energyCost;
      if (stress) effects.stress = stress;
      const debt = defer > 0 && deferDay <= 30 ? { day: deferDay, amount: defer } : undefined;
      const sim = simulatePlan(g, effects, debt?.amount ?? 0); // the simulate_plan tool
      const steps = Array.isArray(x.steps) ? x.steps.filter((t): t is string => typeof t === "string").slice(0, 3) : [];
      out.push({
        choice: {
          label: fitText(x.title, 70),
          effects,
          debt,
          note: fitText(`${debt ? `Pay ${formatMoney(debt.amount, placeOf(s))} later, on day ${debt.day}. ` : ""}${steps.map((t) => t.trim().replace(/([^.!?])$/, "$1.")).join(" ")}`, 260),
        },
        survives: sim.survives,
        margin: sim.margin,
      });
    }
    if (out.length < 2) throw new Error("too few plans");
    return out;
  };
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { state?: unknown; shock?: unknown };
  const s = readSnapshot(body.state);
  const shock = SHOCKS.includes(body.shock as ShockId) ? (body.shock as ShockId) : null;
  if (!shock) return Response.json({ error: "Unknown shock" }, { status: 400 });

  const cost = shockCost(shock, s.allowance, placeOf(s).rate);
  const info = shockInfo(shock, s.place);
  const messages: AiMessage[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content: `${describe(s)}\nThe shock: ${info.title}. ${info.story}\nCost: ${formatMoney(cost, placeOf(s))} (${cost} ${placeOf(s).currency}). Write 3 plans.` },
  ];

  try {
    let { data, model } = await askJson(messages, checkPlans(s, cost));
    let rounds = 1;
    // Agent step: if no plan survives the simulation, show the results and ask for a revision.
    if (!data.some((p) => p.survives)) {
      messages.push(
        { role: "assistant", content: JSON.stringify({ plans: data.map((p) => p.choice.label) }) },
        {
          role: "user",
          content: `simulate_plan results: ${data
            .map((p) => `"${p.choice.label}": short by ${formatMoney(-p.margin, placeOf(s))}`)
            .join("; ")}. None survives to day 30. Revise: use more extraIncome or defer, and protect the wallet. Same JSON shape.`,
        },
      );
      try {
        const second = await askJson(messages, checkPlans(s, cost));
        if (second.data.some((p) => p.survives) || second.data.length >= data.length) {
          ({ data, model } = second);
          rounds = 2;
        }
      } catch {
        // keep the first round
      }
    }
    data.sort((a, b) => Number(b.survives) - Number(a.survives) || b.margin - a.margin);
    return Response.json({ plans: data.map((p) => p.choice), rounds, model });
  } catch (err) {
    console.error("[advise] AI failed:", (err as Error).message);
    return Response.json({ plans: [], error: "The advisor is busy." });
  }
}
