// Browser side of the AI: keeps a small queue of Game Master cards and fetches the Crisis
// Advisor's plans a few days before a shock, so the player never waits for the AI.
// If the AI is slow or down, the deck and the built-in shock plans are used instead.

import type { Game, ShockId } from "./engine";
import { snapshot } from "./snapshot";
import type { Choice, GameEvent } from "./types";

let gameKey = "";
let queue: GameEvent[] = [];
let inflight = false;
let pauseUntilDay = 0;
const served = new Map<number, GameEvent>();
const advice = new Map<ShockId, Choice[]>();
const adviceAsked = new Set<ShockId>();
const usedTitles: string[] = [];
const recentThemes: string[] = []; // newest last

const keyOf = (g: Game) => g.runId;

/** A new game resets everything; answers for an old game are ignored. */
function sync(g: Game) {
  const k = keyOf(g);
  if (k === gameKey) return;
  gameKey = k;
  queue = [];
  inflight = false;
  pauseUntilDay = 0;
  served.clear();
  advice.clear();
  adviceAsked.clear();
  usedTitles.length = 0;
  recentThemes.length = 0;
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function refill(g: Game) {
  if (inflight || queue.length >= 2 || g.day < pauseUntilDay || g.day >= 30) return;
  inflight = true;
  const key = gameKey;
  post<{ cards?: GameEvent[] }>("/api/event", snapshot(g, usedTitles, recentThemes))
    .then((d) => {
      if (key !== gameKey) return;
      const seen = new Set([...usedTitles, ...queue.map((c) => c.title)].map((t) => t.toLowerCase()));
      const fresh = (d.cards ?? []).filter((c) => !seen.has(c.title.toLowerCase()));
      if (!fresh.length) pauseUntilDay = g.day + 2; // the AI is busy: try again in two days
      queue.push(...fresh);
    })
    .catch(() => {
      if (key === gameKey) pauseUntilDay = g.day + 2;
    })
    .finally(() => {
      if (key === gameKey) inflight = false;
    });
}

function askAdvice(g: Game, id: ShockId) {
  if (adviceAsked.has(id)) return;
  adviceAsked.add(id);
  const key = gameKey;
  post<{ plans?: Choice[] }>("/api/advise", { state: snapshot(g, usedTitles, recentThemes), shock: id })
    .then((d) => {
      if (key === gameKey && d.plans?.length) advice.set(id, d.plans);
    })
    .catch(() => {});
}

function prefetchAdvice(g: Game) {
  for (const s of g.shocks) if (s.day > g.day && s.day - g.day <= 5) askAdvice(g, s.id);
  if (g.energy <= 30) askAdvice(g, "sick");
}

/** Today's event card: an AI card if one is ready, otherwise `fallback` (the deck). */
export function nextCard(g: Game, fallback: (g: Game) => GameEvent): GameEvent {
  sync(g);
  const already = served.get(g.day);
  if (already) return already;
  // Prefer a card whose topic wasn't served in the last two days.
  const fresh = (c: GameEvent) => !c.theme || !recentThemes.slice(-2).includes(c.theme);
  const at = queue.findIndex(fresh);
  const ai = at >= 0 ? queue.splice(at, 1)[0] : queue.shift();
  let card = ai ? { ...ai, day: g.day } : fallback(g);
  for (let tries = 0; !ai && !fresh(card) && tries < 6; tries++) card = fallback(g);
  served.set(g.day, card);
  usedTitles.push(card.title);
  if (card.theme) recentThemes.push(card.theme);
  refill(g);
  prefetchAdvice(g);
  return card;
}

/** The advisor's plans for this shock, adjusted to the player's numbers today; null if not ready. */
export function adviceFor(g: Game, id: ShockId): Choice[] | null {
  sync(g);
  prefetchAdvice(g);
  const plans = advice.get(id);
  if (!plans) return null;
  return plans.map((p) => {
    const fundDrain = -(p.effects.fund ?? 0);
    if (fundDrain <= g.fund) return p;
    // The fund shrank since the plan was made: the rest comes from the wallet.
    const extra = fundDrain - g.fund;
    return {
      ...p,
      effects: { ...p.effects, fund: g.fund ? -g.fund : undefined, money: (p.effects.money ?? 0) - extra },
    };
  });
}
