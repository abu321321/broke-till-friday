"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import CalendarSheet from "@/components/calendar-sheet";
import CoachReport from "@/components/coach-report";
import { play } from "@/components/sound";
import { DAYS } from "@/lib/budget";
import { pickDeckEvent } from "@/lib/deck";
import { busFare, chooseEvent, chooseMeal, MEAL_PLAN_DAYS, mealsFor, newGame, score, type Game as GameState } from "@/lib/engine";
import { formatMoney, placeById } from "@/lib/places";
import type { BudgetPlan, Choice, Effects } from "@/lib/types";

type Fmt = (n: number) => string;

const EVENT_SECONDS = 35;


/** Card text without emoji: the words carry the meaning, in the same typeface as the rest. */
const plain = (text: string) => text.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s+/g, " ").trim();

const signed = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n)}`;

function EffectList({ e, rm }: { e: Effects; rm: Fmt }) {
  const items: { text: string; good: boolean }[] = [];
  if (e.money) items.push({ text: `${e.money > 0 ? "+" : "−"}${rm(Math.abs(e.money))}`, good: e.money > 0 });
  if (e.fund) items.push({ text: `Fund ${e.fund > 0 ? "+" : "−"}${rm(Math.abs(e.fund))}`, good: e.fund > 0 });
  if (e.energy) items.push({ text: `Energy ${signed(e.energy)}`, good: e.energy > 0 });
  if (e.stress) items.push({ text: `Stress ${signed(e.stress)}`, good: e.stress < 0 });
  if (!items.length) return <span className="text-soft">No change</span>;
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1">
      {items.map((i) => (
        <span key={i.text} className={`font-semibold whitespace-nowrap tabular-nums ${i.good ? "text-good" : "text-bad"}`}>
          {i.text}
        </span>
      ))}
    </span>
  );
}

function Meter({ label, value, color, danger }: { label: string; value: number; color: string; danger: boolean }) {
  return (
    <div>
      <p className="text-soft">{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${danger ? "text-bad" : ""}`}>{Math.round(value)}</p>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-well">
        <div className={`h-full rounded-full ${color} transition-[width] duration-500`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function ChoiceButton({ choice, index, onPick, rm }: { choice: Choice; index: number; onPick: () => void; rm: Fmt }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className="flex w-full gap-4 press rounded-3xl bg-well px-5 py-3.5 text-left hover:bg-well-hover"
    >
      <kbd className="hidden w-4 shrink-0 text-center font-sans text-lg leading-7 font-semibold text-soft sm:block">{index + 1}</kbd>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-6">
          <span className="text-lg leading-7 font-semibold">{plain(choice.label)}</span>
          <EffectList e={choice.effects} rm={rm} />
        </span>
        {choice.note && <span className="mt-1 block text-soft">{plain(choice.note)}</span>}
      </span>
    </button>
  );
}

/** The sounds for one turn, worked out from what changed on screen. */
function playTurn(before: GameState, now: GameState) {
  if (now.status !== before.status) return play(now.status === "won" ? "win" : now.status === "playing" ? "page" : "lose");
  play("tap");
  const newDay = now.day !== before.day;
  // The daily bus fare is charged overnight; it is not something the player just chose to buy.
  const change = now.money + now.fund - before.money - before.fund + (newDay ? busFare(before) : 0);
  if (Math.abs(change) >= 0.01) play(change > 0 ? "earn" : "spend", 0.05);
  if (now.event?.kind === "shock" && now.event !== before.event) play("emergency", 0.3);
  if (newDay) play("page", 0.22);
}

/** Seconds left at which the timer ticks: closer together as time runs out. */
const TICKS = [4, 3, 2, 1.4, 0.9, 0.5, 0.2];

/** Countdown for one event card. Remounted (by key) for each card; calls onExpire once at zero. */
function EventTimer({ onExpire }: { onExpire: () => void }) {
  const [left, setLeft] = useState(EVENT_SECONDS);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);
  useEffect(() => {
    const end = Date.now() + EVENT_SECONDS * 1000;
    let nextTick = 0;
    const t = setInterval(() => {
      const s = Math.max(0, (end - Date.now()) / 1000);
      setLeft(s);
      if (s > 0 && s <= TICKS[nextTick]) {
        play("tick");
        while (s <= TICKS[nextTick]) nextTick++;
      }
      if (s <= 0) {
        clearInterval(t);
        expire.current();
      }
    }, 100);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="mt-4">
      <div className="h-2 overflow-hidden rounded-full bg-well" aria-hidden>
        <div className={`h-full ${left < 4 ? "bg-meter-stress" : "bg-link"}`} style={{ width: `${(left / EVENT_SECONDS) * 100}%` }} />
      </div>
      <p className="mt-2 text-soft tabular-nums">Decide in {Math.ceil(left)}s, or you go along with the first option.</p>
    </div>
  );
}

export default function Game({ plan, onExit }: { plan: BudgetPlan; onExit: () => void }) {
  const currentPlace = placeById(plan.place);
  const rm: Fmt = (n) => formatMoney(n, currentPlace);
  const [g, setG] = useState<GameState>(() => newGame(plan));
  const busy = useRef(false);

  const pick = useCallback((index: number) => {
    if (busy.current) return;
    busy.current = true;
    setG((cur) => {
      if (cur.status !== "playing") return cur;
      if (cur.phase === "meal") return chooseMeal(cur, index, pickDeckEvent);
      if (cur.phase === "event" && cur.event && index < cur.event.choices.length) return chooseEvent(cur, index, pickDeckEvent);
      return cur;
    });
    setTimeout(() => (busy.current = false), 250);
  }, []);

  const heard = useRef(g);
  useEffect(() => {
    if (heard.current === g) return;
    playTurn(heard.current, g);
    heard.current = g;
  }, [g]);

  // Timer on ordinary event cards (not on shocks): when it runs out, the first choice happens.
  const timed = g.phase === "event" && g.event?.kind !== "shock";
  const eventKey = `${g.day}-${g.phase}-${g.event?.title ?? ""}`;

  // Keys 1-3 pick a choice.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 3) pick(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pick]);

  const daysLeft = Math.max(1, DAYS - g.day + 1);
  const perDay = (g.money + g.fund) / daysLeft;
  const tight = perDay < plan.dailyBudget * 0.7;

  if (g.status !== "playing") {
    const { points, stars } = score(g);
    const won = g.status === "won";
    const headline = won ? "You made it to payday!" : g.status === "broke" ? "Broke." : "Burnout.";
    const sub = won
      ? `You survived ${DAYS} days in ${currentPlace.city}.`
      : g.status === "broke"
        ? `Your wallet and emergency fund ran dry on day ${g.day}.`
        : `Stress hit 100 on day ${g.day}. Money isn't the only thing you have to budget.`;
    return (
      <section className="mx-auto w-full max-w-3xl">
        <CalendarSheet left={won ? "Payday" : `Day ${g.day}`} right={`${DAYS}-day month`} alarm={!won}>
          <h2 className="text-4xl leading-tight font-bold tracking-tight sm:text-5xl">{headline}</h2>
          <p className="mt-3 max-w-[60ch] text-lg">{sub}</p>
          {won && (
            <p className="mt-4 text-xl font-semibold">
              {points} points, {stars} of 3 stars
            </p>
          )}
          <dl className="mt-6 divide-y divide-line border-y border-line">
            {[
              ["Wallet", rm(Math.max(0, g.money))],
              ["Emergency fund", rm(g.fund)],
              ["Savings", rm(g.savings)],
              ["Spent", rm(g.spent)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-3 text-lg">
                <dt>{k}</dt>
                <dd className="font-bold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <CoachReport g={g} />
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setG(newGame(plan))}
              className="flex-1 press rounded-full bg-action px-6 py-3 text-lg font-semibold text-action-ink hover:bg-action-hover"
            >
              Play this month again
            </button>
            <button type="button" onClick={onExit} className="press rounded-full bg-well px-6 py-3 font-semibold hover:bg-well-hover">
              New budget
            </button>
          </div>
        </CalendarSheet>
      </section>
    );
  }

  const meals = mealsFor(g);
  const shock = g.event?.kind === "shock";

  return (
    <section className="mx-auto w-full max-w-3xl space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-4 glass rounded-[2rem] p-5 sm:grid-cols-4 sm:px-7">
        <div>
          <p className="text-soft">Wallet</p>
          <p className={`text-2xl font-bold tabular-nums ${tight ? "text-bad" : ""}`}>{rm(g.money)}</p>
          <p className={`text-sm tabular-nums ${tight ? "font-semibold text-bad" : "text-soft"}`}>
            {rm(Math.round(perDay * 100) / 100)} a day left
          </p>
        </div>
        <div>
          <p className="text-soft">Emergency fund</p>
          <p className="text-2xl font-bold tabular-nums">{rm(g.fund)}</p>
          <p className="text-sm text-soft">For visa, hospital</p>
        </div>
        <Meter label="Stress" value={g.stress} color="bg-meter-stress" danger={g.stress >= 75} />
        <Meter label="Energy" value={g.energy} color="bg-meter-energy" danger={g.energy <= 20} />
      </div>

      {/* Today's calendar page */}
      <CalendarSheet
        key={eventKey}
        alarm={shock}
        className={shock ? "animate-shake" : "animate-settle"}
        left={g.phase === "meal" ? `Meal plan, days ${g.day}–${Math.min(DAYS, g.day + MEAL_PLAN_DAYS - 1)}` : shock ? "Emergency" : g.event?.kind === "social" ? "Social" : "Daily life"}
        right={`Bus ${rm(busFare(g))} a day`}
      >
        <div className="gap-7 sm:flex">
          <p className="mb-4 flex items-center gap-3 sm:mb-0 sm:block sm:shrink-0 sm:text-center">
            <span className="day-tile">
              <span className="block text-base leading-5 font-semibold text-[#c4161f]">Day </span>
              <span className="block text-5xl leading-none font-medium tracking-tight tabular-nums">{g.day}</span>
            </span>
            <span className="text-soft sm:mt-2 sm:block">of {DAYS} days</span>
          </p>

          <div className="min-w-0 flex-1">
            {g.phase === "meal" ? (
              <>
                <h2 className="text-2xl leading-tight font-bold">How will you eat for the next {Math.min(MEAL_PLAN_DAYS, DAYS - g.day + 1)} days?</h2>
                <p className="mt-2 text-soft">Your plan says about {rm(plan.dailyBudget)} a day. Each option repeats every day until the next plan.</p>
                <div className="mt-4 grid gap-3">
                  {meals.map((m, i) => (
                    <ChoiceButton key={m.label} choice={m} index={i} onPick={() => pick(i)} rm={rm} />
                  ))}
                </div>
              </>
            ) : g.event ? (
              <>
                <h2 className="text-2xl leading-tight font-bold">{plain(g.event.title)}</h2>
                <p className="mt-2 text-lg">{plain(g.event.story)}</p>
                {shock && g.event.cost !== undefined && (
                  <p className="mt-3 text-lg font-bold text-bad">
                    It costs {rm(g.event.cost)}. Your fund has {rm(g.fund)}.
                  </p>
                )}
                {timed && <EventTimer key={eventKey} onExpire={() => pick(0)} />}
                <div className="mt-4 grid gap-3">
                  {g.event.choices.map((c, i) => (
                    <ChoiceButton key={c.label} choice={c} index={i} onPick={() => pick(i)} rm={rm} />
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </CalendarSheet>

      {/* What just happened */}
      <div className="glass rounded-[2rem] p-5 sm:px-7">
        <h3 className="font-bold">What just happened</h3>
        {g.lastNote && <p className="mt-1">{plain(g.lastNote)}</p>}
        <ul className="mt-1 space-y-1 text-soft">
          {g.log.slice(0, 4).map((l, i) => (
            <li key={`${i}-${l}`}>{plain(l)}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
