import { askJson } from "@/lib/ai";
import { describe, placeOf, readSnapshot, type Snapshot } from "@/lib/snapshot";
import { THEMES } from "@/lib/deck";
import type { Choice, GameEvent } from "@/lib/types";

// AI Game Master: writes the next event cards for this player, based on their state.
// Body: Snapshot. Reply: { cards: GameEvent[], model } (cards may be empty; the game then uses its deck).

export const maxDuration = 60;

const SYSTEM = `You are the Game Master of "Broke Till Friday", a game about surviving one month as an
international student abroad on a tight allowance. The player's city and currency are given below.
Write the next 3 event cards for THIS player. React to their state:
- money running low: temptations that test discipline, but also real ways to earn or save (tutoring, free food events, selling old things);
- stress high: social invitations and small comforts that cost money;
- energy low: cards where the cheap option costs energy;
- doing well: a bigger temptation (a trip, a sale, a friend's birthday).
Use real life in THAT city: its cheap foods, transport, delivery and shopping apps, neighbourhoods, weather, plus the hostel, lecturers,
group projects, housemates and family calls. Never repeat a used title. No visa or hospital cards (the game has those).
Every card has 2 or 3 choices with real trade-offs; no choice is free of cost in every way.
Give every card a "theme" from this list: ${THEMES.join(", ")}. The 3 cards must have 3 DIFFERENT themes,
and none of them may be one of the recent themes given below. Vary the situations: not always rain, eating out or group projects.
Money values are in the player's currency and must fit their price level given below.
Effects are changes: money in local currency (negative = spend), stress and energy in points (-20..+20).
Reply with JSON only:
{"cards":[{"kind":"daily"|"social","theme":"one theme","title":"emoji + 2-5 words","story":"1-2 sentences, second person","choices":[{"label":"short action","effects":{"money":-8,"stress":-6,"energy":-4},"note":"optional, under 12 words"}]}]}`;

const clamp = (n: unknown, min: number, max: number) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : 0;
};

function checkCards(s: Snapshot) {
  return (raw: unknown): GameEvent[] => {
    const cards = (raw as { cards?: unknown })?.cards;
    if (!Array.isArray(cards)) throw new Error("cards missing");
    const used = new Set(s.usedTitles.map((t) => t.toLowerCase()));
    const avoid = new Set(s.recentThemes.slice(-3));
    const seenThemes = new Set<string>();
    const out: GameEvent[] = [];
    for (const c of cards.slice(0, 4)) {
      const card = c as { kind?: unknown; theme?: unknown; title?: unknown; story?: unknown; choices?: unknown };
      const theme = typeof card.theme === "string" && THEMES.includes(card.theme) ? card.theme : undefined;
      if (theme && (avoid.has(theme) || seenThemes.has(theme))) continue;
      if (typeof card.title !== "string" || typeof card.story !== "string" || !Array.isArray(card.choices)) continue;
      if (used.has(card.title.toLowerCase()) || /visa|hospital|permit/i.test(card.title)) continue;
      const choices: Choice[] = card.choices.slice(0, 3).flatMap((ch) => {
        const x = ch as { label?: unknown; effects?: Record<string, unknown>; note?: unknown };
        if (typeof x.label !== "string" || !x.label.trim()) return [];
        const e = x.effects ?? {};
        const effects: Choice["effects"] = {};
        const k = s.priceScale * placeOf(s).rate;
        const step = k < 5 ? 0.5 : 10 ** Math.floor(Math.log10(k));
        const money = Math.round(clamp(e.money, -50 * k, 60 * k) / step) * step;
        const stress = Math.round(clamp(e.stress, -20, 20));
        const energy = Math.round(clamp(e.energy, -25, 15));
        if (money) effects.money = money;
        if (stress) effects.stress = stress;
        if (energy) effects.energy = energy;
        return [{ label: x.label.trim().slice(0, 70), effects, note: typeof x.note === "string" ? x.note.slice(0, 90) : undefined }];
      });
      if (choices.length < 2) continue;
      if (theme) seenThemes.add(theme);
      out.push({
        id: `ai-${Date.now().toString(36)}-${out.length}`,
        day: s.day,
        kind: card.kind === "social" ? "social" : "daily",
        theme,
        title: card.title.trim().slice(0, 48),
        story: card.story.trim().slice(0, 260),
        choices,
      });
    }
    if (!out.length) throw new Error("no valid cards");
    return out;
  };
}

export async function POST(req: Request) {
  const s = readSnapshot(await req.json().catch(() => ({})));
  try {
    const { data, model } = await askJson(
      [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: `${describe(s)}\nTitles already used: ${s.usedTitles.join("; ") || "none"}.\nRecent themes (avoid these): ${s.recentThemes.join(", ") || "none"}.\nWrite the next 3 cards.`,
        },
      ],
      checkCards(s),
    );
    return Response.json({ cards: data, model });
  } catch (err) {
    console.error("[event] AI failed:", (err as Error).message);
    return Response.json({ cards: [], error: "The Game Master is busy." });
  }
}
