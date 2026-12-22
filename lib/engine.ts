// Game engine: pure functions, no React. One day = one turn:
// morning (pay debts, bus fare) → meal choice → event card → night (sleep, stress).

import { DAYS } from "./budget";
import { formatMoney, localize, placeById, priceStep } from "./places";
import type { BudgetPlan, Choice, Effects, GameEvent, Stats } from "./types";

export type Status = "playing" | "won" | "broke" | "burnout";
export type Phase = "meal" | "event" | "over";

export type Debt = { day: number; amount: number; label: string };

export type Game = Stats & {
  runId: string; // new for every run
  day: number;
  phase: Phase;
  status: Status;
  allowance: number;
  dailyBudget: number;
  priceScale: number; // everyday prices × this, see priceScaleFor
  place: string; // Place id; money is in this place's currency
  rate: number; // local currency per ringgit of base price
  savings: number; // set aside at the start; counts toward the score
  spent: number; // total spent this month, local currency
  debts: Debt[];
  mealPlan: number | null; // meal index chosen for the current 3-day block
  mealPlanUntil: number; // last day of that block
  shocks: { day: number; id: ShockId }[];
  log: string[]; // newest first
  event: GameEvent | null;
  deckUsed: string[];
  lastDelta: Effects | null;
  lastNote: string | null;
};

export const BUS_FARE = 1.4;
/** Meals are planned for this many days at a time, so the same question isn't asked every day. */
export const MEAL_PLAN_DAYS = 3;
const SLEEP_ENERGY = 8;
const DAILY_STRESS = 2;

export const MEALS: Choice[] = [
  { label: "🍳 Cook at home", effects: { money: -4, energy: -10 }, note: "Cheap, but cooking after class drains you." },
  { label: "🍛 Mamak with friends", effects: { money: -8, stress: -4 }, note: "Roti canai and teh tarik fix most things." },
  { label: "🛵 Order Grab Food", effects: { money: -15, energy: 4, stress: -8 }, note: "Easy and comforting, hard on the wallet." },
];

// ---------- shocks ----------

export type ShockId = "visa" | "kmc" | "laptop" | "sick";

const SHOCKS: Record<ShockId, { share: number; min: number }> = {
  visa: { share: 0.35, min: 100 },
  kmc: { share: 0.12, min: 40 },
  laptop: { share: 0.18, min: 60 },
  sick: { share: 0.12, min: 40 },
};

/** Title and story of a shock, in the player's country. */
export function shockText(id: ShockId, placeId: string): { title: string; story: string } {
  const p = placeById(placeId);
  if (id === "visa") return p.visa;
  if (id === "kmc") return { title: p.hospital.title, story: p.hospital.story };
  if (id === "sick") return { title: "🤒 You collapse from exhaustion", story: p.hospital.sick };
  return { title: "💻 Laptop screen dies", story: "Your laptop screen goes black two days before a project deadline. The repair shop can fix it today, for a price." };
}

/** Money in the player's currency. */
export const fm = (g: Pick<Game, "place">, n: number) => formatMoney(n, placeById(g.place));

export function shockCost(id: ShockId, allowance: number, rate = 1): number {
  const s = SHOCKS[id];
  return Math.max(Math.round(s.min * rate), Math.round(allowance * s.share));
}

/** Smallest amount needed per day to get through: cook every day and take the bus. */
export const SURVIVAL_PER_DAY = 4 + BUS_FARE;

/** simulate_plan: after these effects (and future debts), can the player reach day 30 on survival spending? */
export function simulatePlan(g: Game, effects: Effects, extraDebt = 0): { survives: boolean; margin: number } {
  const money = g.money + (effects.money ?? 0);
  const fund = g.fund + (effects.fund ?? 0);
  const daysLeft = DAYS - g.day + 1;
  const debts = g.debts.reduce((s, d) => s + d.amount, 0) + extraDebt;
  const margin = Math.round(money + fund - debts - daysLeft * SURVIVAL_PER_DAY * g.priceScale * g.rate);
  return { survives: money + fund >= 0 && margin >= 0, margin };
}

/** AI Crisis Advisor plans, set by the browser (lib/ai-director.ts). Null means "not ready". */
let advisor: ((g: Game, id: ShockId) => Choice[] | null) | null = null;
export function setAdvisor(fn: typeof advisor) {
  advisor = fn;
}

export function shockInfo(id: ShockId, placeId: string) {
  return shockText(id, placeId);
}

/** The shock card, with recovery choices worked out from the player's real numbers. */
export function shockEvent(g: Game, id: ShockId): GameEvent {
  const s = shockText(id, g.place);
  const cost = shockCost(id, g.allowance, g.rate);
  const fromFund = Math.min(g.fund, cost);
  const rest = cost - fromFund;
  const choices: Choice[] = [];

  const tag = (c: Choice, extraDebt = c.debt?.amount ?? 0): Choice => {
    const sim = simulatePlan(g, c.effects, extraDebt);
    return {
      ...c,
      note: `${c.note ?? ""} ${sim.survives ? `✅ Survives the month (${fm(g, sim.margin)} spare)` : `⚠️ Short by ${fm(g, -sim.margin)} at survival spending`}`.trim(),
    };
  };

  const aiPlans = advisor?.(g, id);
  if (aiPlans?.length) {
    return {
      id: `ai-shock-${id}`,
      day: g.day,
      kind: "shock",
      title: s.title,
      story: `${s.story} Your AI advisor worked out these plans from your numbers.`,
      cost,
      choices: aiPlans.map((c) => tag(c)),
    };
  }

  if (rest === 0) {
    choices.push(tag({ label: `Pay ${fm(g, cost)} from the emergency fund`, effects: { fund: -cost, stress: 5 }, note: "This is exactly what the fund is for." }));
  } else {
    choices.push(
      tag({
        label: fromFund > 0 ? `Empty the fund (${fm(g, fromFund)}) + ${fm(g, rest)} from wallet` : `Pay ${fm(g, cost)} from your wallet`,
        effects: { fund: -fromFund, money: -rest, stress: 10 },
        note: "Pay it all now and live tight.",
      }),
    );
  }
  const shift = Math.round(cost * 0.6);
  choices.push(
    tag({
      label: `Take extra shifts (+${fm(g, shift)}) and pay`,
      effects: { fund: -fromFund, money: shift - rest, energy: -30, stress: 8 },
      note: "Three evening shifts at a café. Money now, energy gone.",
    }),
  );
  if (id === "visa" || id === "laptop") {
    const half = Math.ceil(cost / 2);
    const nowFund = Math.min(g.fund, half);
    choices.push(
      tag(
        {
          label: `Pay half now, ${fm(g, cost - half)} on day 28`,
          effects: { fund: -nowFund, money: -(half - nowFund), stress: 12 },
          debt: { day: 28, amount: cost - half },
          note: "Ask nicely for an instalment. It buys time, not money.",
        },
        cost - half,
      ),
    );
  }
  return { day: g.day, kind: "shock", title: s.title, story: s.story, cost, choices };
}

// ---------- game flow ----------

function randInt(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function newGame(plan: BudgetPlan): Game {
  const wallet = plan.buckets.filter((b) => b.daily).reduce((s, b) => s + b.amount, 0);
  const second: ShockId = Math.random() < 0.5 ? "kmc" : "laptop";
  return {
    runId: Math.random().toString(36).slice(2),
    day: 1,
    phase: "meal",
    status: "playing",
    allowance: plan.allowance,
    dailyBudget: plan.dailyBudget,
    priceScale: priceScaleFor(plan.allowance / placeById(plan.place).rate),
    place: placeById(plan.place).id,
    rate: placeById(plan.place).rate,
    money: wallet,
    fund: plan.fundTarget,
    savings: plan.savings,
    stress: 15,
    energy: 80,
    spent: 0,
    debts: [],
    mealPlan: null,
    mealPlanUntil: 0,
    shocks: [
      { day: randInt(11, 14), id: "visa" },
      { day: randInt(19, 24), id: second },
    ],
    log: [`Day 1. ${formatMoney(wallet, placeById(plan.place))} in your wallet, ${formatMoney(plan.fundTarget, placeById(plan.place))} in the emergency fund.`],
    event: null,
    deckUsed: [],
    lastDelta: null,
    lastNote: null,
  };
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Everyday prices follow the budget: a student on RM 400 eats at cheaper stalls and takes
 * cheaper options than one on RM 1,500. Shocks (visa, KMC) already scale with the allowance.
 */
export function priceScaleFor(allowance: number): number {
  return Math.max(0.5, Math.min(1.6, allowance / 750));
}

/** A base price (in ringgit) in the player's currency and price level, rounded to a sensible step. */
const scaleMoney = (rm: number, g: Pick<Game, "priceScale" | "rate" | "place">) => {
  const step = priceStep(placeById(g.place));
  return Math.round((rm * g.priceScale * g.rate) / step) * step;
};

export function scaleEffects(e: Effects, g: Pick<Game, "priceScale" | "rate" | "place">): Effects {
  return e.money === undefined ? e : { ...e, money: scaleMoney(e.money, g) };
}

export function scaleEvent(ev: GameEvent, g: Game): GameEvent {
  const p = placeById(g.place);
  const swap = (s: string) => localize(s.replace(/RM (\d+)/g, (_, n) => fm(g, scaleMoney(Number(n), g))), p);
  return {
    ...ev,
    title: swap(ev.title),
    story: swap(ev.story),
    choices: ev.choices.map((c) => ({ ...c, label: swap(c.label), note: c.note && swap(c.note), effects: scaleEffects(c.effects, g) })),
  };
}

/** The three meal options at this player's price level. */
export function mealsFor(g: Game): Choice[] {
  const p = placeById(g.place);
  const local = [MEALS[0], { ...MEALS[1], ...p.cheapEat }, { ...MEALS[2], ...p.delivery }];
  return local.map((m) => ({ ...m, effects: scaleEffects(m.effects, g) }));
}

export const busFare = (g: Game) => scaleMoney(BUS_FARE, g);

/** Apply stat changes. Overspending is covered from the fund; when both are empty you are broke. */
export function applyEffects(g: Game, e: Effects): Game {
  let money = round2(g.money + (e.money ?? 0));
  let fund = round2(g.fund + (e.fund ?? 0));
  const log = [...g.log];
  if (money < 0 && fund > 0) {
    const take = Math.min(fund, -money);
    fund = round2(fund - take);
    money = round2(money + take);
    log.unshift(`Wallet empty: ${fm(g, take)} taken from the emergency fund.`);
  }
  const spent = round2(g.spent + Math.max(0, -(e.money ?? 0)) + Math.max(0, -(e.fund ?? 0)));
  return {
    ...g,
    money,
    fund: Math.max(0, fund),
    stress: clamp(g.stress + (e.stress ?? 0)),
    energy: clamp(g.energy + (e.energy ?? 0)),
    spent,
    log,
    lastDelta: e,
  };
}

export function checkStatus(g: Game): Game {
  let status: Status = "playing";
  if (g.money < 0) status = "broke";
  else if (g.stress >= 100) status = "burnout";
  else if (g.day > DAYS) status = "won";
  return status === "playing" ? g : { ...g, status, phase: "over", event: null };
}

/** Player picked a meal. Then the event for today (shock, sick day, or a deck card) is shown. */
export function chooseMeal(g: Game, index: number, pickEvent: (g: Game) => GameEvent): Game {
  const meal = mealsFor(g)[index];
  let next = applyEffects(g, meal.effects);
  const until = Math.min(DAYS, g.day + MEAL_PLAN_DAYS - 1);
  next = {
    ...next,
    mealPlan: index,
    mealPlanUntil: until,
    lastNote: meal.note ?? null,
    log: [`Meal plan until day ${until}: ${meal.label.replace(/^\W+/, "")}.`, ...next.log],
  };
  return toEvent(next, pickEvent);
}

/** After the meal: today's shock, a forced hospital visit, or an event card. */
function toEvent(g: Game, pickEvent: (g: Game) => GameEvent): Game {
  const next = checkStatus(g);
  if (next.status !== "playing") return next;

  // Exhaustion forces a hospital visit.
  if (next.energy <= 0) return { ...next, phase: "event", event: shockEvent(next, "sick") };
  const shock = next.shocks.find((s) => s.day === next.day);
  if (shock) return { ...next, phase: "event", event: shockEvent(next, shock.id) };
  const ev = pickEvent(next);
  // AI cards are written for this player's price level already; deck cards are scaled.
  return { ...next, phase: "event", event: ev.id?.startsWith("ai-") ? ev : scaleEvent(ev, next) };
}

/** Player picked a choice on the event card. Then night falls and the next day starts. */
export function chooseEvent(g: Game, index: number, pickEvent?: (g: Game) => GameEvent): Game {
  if (!g.event) return g;
  const choice = g.event.choices[index];
  let next = applyEffects(g, choice.effects);
  const log = [`${g.event.title.replace(/^\W+/, "")}: ${choice.label}.`, ...next.log];

  // Instalment choices leave a debt for day 28.
  const instalment = choice.debt ?? null;
  const debts = instalment ? [...next.debts, { ...instalment, label: g.event.title }] : next.debts;
  if (g.event.kind === "shock" && /exhaustion/.test(g.event.title)) next = { ...next, energy: Math.max(next.energy, 45) };

  next = { ...next, debts, log, lastNote: choice.note ?? null, deckUsed: g.event.id ? [...g.deckUsed, g.event.id] : g.deckUsed };
  next = checkStatus(next);
  if (next.status !== "playing") return next;
  return startDay({ ...next, day: next.day + 1, event: null }, pickEvent);
}

/** Night and morning: sleep, daily stress, bus fare, debts that fall due, then the planned meal. */
function startDay(g: Game, pickEvent?: (g: Game) => GameEvent): Game {
  if (g.day > DAYS) return checkStatus(g);
  let next = applyEffects(g, { energy: SLEEP_ENERGY, stress: DAILY_STRESS, money: -busFare(g) });
  const due = next.debts.filter((d) => d.day === next.day);
  for (const d of due) {
    next = applyEffects(next, { money: -d.amount, stress: 5 });
    next = { ...next, log: [`Instalment due: ${fm(g, d.amount)} for ${d.label.replace(/^\W+/, "")}.`, ...next.log] };
  }
  next = { ...next, debts: next.debts.filter((d) => d.day !== next.day), phase: "meal", lastDelta: null };
  next = checkStatus(next);
  // Inside a meal plan: eat the planned meal and go straight to today's card.
  if (next.status === "playing" && pickEvent && next.mealPlan !== null && next.day <= next.mealPlanUntil) {
    const meal = mealsFor(next)[next.mealPlan];
    next = applyEffects(next, meal.effects);
    next = { ...next, log: [`${meal.label.replace(/^\W+/, "")} (meal plan).`, ...next.log] };
    return toEvent(next, pickEvent);
  }
  return next;
}

/** Final score: money kept matters most, stress costs points. */
export function score(g: Game): { points: number; stars: number } {
  if (g.status !== "won") return { points: 0, stars: 0 };
  const kept = g.money + g.fund + g.savings;
  const points = Math.max(0, Math.round(kept * 2 + (100 - g.stress) * 3 + g.energy));
  const keptShare = kept / g.allowance;
  const stars = keptShare >= 0.25 && g.stress < 60 ? 3 : keptShare >= 0.1 ? 2 : 1;
  return { points, stars };
}
