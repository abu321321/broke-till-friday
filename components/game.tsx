"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DAYS } from "@/lib/budget";
import { pickDeckEvent } from "@/lib/deck";
import { busFare, chooseEvent, chooseMeal, mealsFor, newGame, score, type Game as GameState } from "@/lib/engine";
import type { BudgetPlan, Choice, Effects } from "@/lib/types";

const EVENT_SECONDS = 35;

const rm = (n: number) => `RM ${n.toLocaleString("en-MY", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

function Chips({ e }: { e: Effects }) {
  const items: { text: string; good: boolean }[] = [];
  if (e.money) items.push({ text: `${e.money > 0 ? "+" : "−"}${rm(Math.abs(e.money))}`, good: e.money > 0 });
  if (e.fund) items.push({ text: `Fund ${e.fund > 0 ? "+" : "−"}${rm(Math.abs(e.fund))}`, good: e.fund > 0 });
  if (e.energy) items.push({ text: `⚡ ${e.energy > 0 ? "+" : ""}${e.energy}`, good: e.energy > 0 });
  if (e.stress) items.push({ text: `😣 ${e.stress > 0 ? "+" : ""}${e.stress}`, good: e.stress < 0 });
  if (!items.length) return <span className="text-xs text-slate-500">no change</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {items.map((i) => (
        <span
          key={i.text}
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${i.good ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}
        >
          {i.text}
        </span>
      ))}
    </span>
  );
}

function Bar({ label, value, color, danger }: { label: string; value: number; color: string; danger: boolean }) {
  return (
    <div className={`rounded-2xl bg-slate-800/70 p-3 ${danger ? "ring-2 ring-rose-500/70" : ""}`}>
      <div className="flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span className={danger ? "font-bold text-rose-300" : "text-slate-200"}>{Math.round(value)}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-950">
        <div className={`h-full rounded-full ${color} transition-all duration-500`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function ChoiceButton({ choice, index, onPick, disabled }: { choice: Choice; index: number; onPick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      className="group w-full rounded-2xl border border-white/10 bg-slate-800/60 p-4 text-left transition hover:-translate-y-0.5 hover:border-amber-300/60 hover:bg-slate-800 disabled:pointer-events-none disabled:opacity-50"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="font-semibold text-slate-100">{choice.label}</span>
        <kbd className="hidden rounded-md border border-white/15 px-1.5 text-xs text-slate-500 sm:inline">{index + 1}</kbd>
      </div>
      <div className="mt-2">
        <Chips e={choice.effects} />
      </div>
      {choice.note && <p className="mt-2 text-xs text-slate-400">{choice.note}</p>}
    </button>
  );
}

/** Countdown for one event card. Remounted (by key) for each card; calls onExpire once at zero. */
function EventTimer({ onExpire }: { onExpire: () => void }) {
  const [left, setLeft] = useState(EVENT_SECONDS);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);
  useEffect(() => {
    const end = Date.now() + EVENT_SECONDS * 1000;
    const t = setInterval(() => {
      const s = Math.max(0, (end - Date.now()) / 1000);
      setLeft(s);
      if (s <= 0) {
        clearInterval(t);
        expire.current();
      }
    }, 100);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="mt-4">
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-800" aria-hidden>
        <div className={`h-full ${left < 4 ? "bg-rose-400" : "bg-amber-300"}`} style={{ width: `${(left / EVENT_SECONDS) * 100}%` }} />
      </div>
      <p className="mt-2 text-xs text-slate-500">Decide in {Math.ceil(left)}s, or you go along with the first option.</p>
    </div>
  );
}

export default function Game({ plan, onExit }: { plan: BudgetPlan; onExit: () => void }) {
  const [g, setG] = useState<GameState>(() => newGame(plan));
  const busy = useRef(false);

  const pick = useCallback((index: number) => {
    if (busy.current) return;
    busy.current = true;
    setG((cur) => {
      if (cur.status !== "playing") return cur;
      if (cur.phase === "meal") return chooseMeal(cur, index, pickDeckEvent);
      if (cur.phase === "event" && cur.event && index < cur.event.choices.length) return chooseEvent(cur, index);
      return cur;
    });
    setTimeout(() => (busy.current = false), 250);
  }, []);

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
    const headline = won ? "You made it to payday! 🎉" : g.status === "broke" ? "Broke. 💸" : "Burnout. 🔥";
    const sub = won
      ? `You survived ${DAYS} days in Penang.`
      : g.status === "broke"
        ? `Your wallet and emergency fund ran dry on day ${g.day}.`
        : `Stress hit 100 on day ${g.day}. Money isn't the only thing you have to budget.`;
    return (
      <section className="mx-auto w-full max-w-xl rounded-3xl border border-white/10 bg-slate-900/80 p-8 text-center text-slate-100 shadow-2xl">
        <h2 className="text-3xl font-black">{headline}</h2>
        <p className="mt-2 text-slate-400">{sub}</p>
        {won && (
          <p className="mt-4 text-4xl" aria-label={`${stars} of 3 stars`}>
            {"★".repeat(stars)}
            <span className="text-slate-700">{"★".repeat(3 - stars)}</span>
          </p>
        )}
        <div className="mt-6 grid grid-cols-2 gap-3 text-left sm:grid-cols-4">
          {[
            ["Wallet", rm(Math.max(0, g.money))],
            ["Emergency fund", rm(g.fund)],
            ["Savings", rm(g.savings)],
            ["Spent", rm(g.spent)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-slate-800/70 p-3">
              <p className="text-xs text-slate-400">{k}</p>
              <p className="font-bold">{v}</p>
            </div>
          ))}
        </div>
        {won && <p className="mt-4 text-lg font-semibold text-amber-300">{points} points</p>}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button onClick={() => setG(newGame(plan))} className="flex-1 rounded-2xl bg-amber-400 px-5 py-3 font-semibold text-slate-950 hover:bg-amber-300">
            Play this month again
          </button>
          <button onClick={onExit} className="rounded-2xl border border-white/15 px-5 py-3 text-sm text-slate-300 hover:bg-white/5">
            New budget
          </button>
        </div>
      </section>
    );
  }

  const meals = mealsFor(g);
  const shock = g.event?.kind === "shock";

  return (
    <section className={`mx-auto w-full max-w-2xl space-y-4 text-slate-100 transition`}>
      {/* Calendar */}
      <div className="flex gap-1" aria-label={`Day ${g.day} of ${DAYS}`}>
        {Array.from({ length: DAYS }, (_, i) => i + 1).map((d) => (
          <div
            key={d}
            className={`h-2 flex-1 rounded-full ${d < g.day ? "bg-amber-400/70" : d === g.day ? "bg-amber-300 shadow-[0_0_8px] shadow-amber-300" : "bg-slate-800"}`}
          />
        ))}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={`rounded-2xl bg-slate-800/70 p-3 ${tight ? "ring-2 ring-rose-500/70" : ""}`}>
          <p className="text-xs text-slate-400">Wallet</p>
          <p className="text-xl font-bold">{rm(g.money)}</p>
          <p className={`text-xs ${tight ? "text-rose-300" : "text-slate-500"}`}>{rm(Math.round(perDay * 100) / 100)}/day left</p>
        </div>
        <div className="rounded-2xl bg-slate-800/70 p-3">
          <p className="text-xs text-slate-400">Emergency fund</p>
          <p className="text-xl font-bold text-emerald-300">{rm(g.fund)}</p>
          <p className="text-xs text-slate-500">for visa, KMC…</p>
        </div>
        <Bar label="😣 Stress" value={g.stress} color="bg-rose-400" danger={g.stress >= 75} />
        <Bar label="⚡ Energy" value={g.energy} color="bg-sky-400" danger={g.energy <= 20} />
      </div>

      {/* Main card */}
      <div
        key={eventKey}
        className={`${shock ? "animate-shake" : "animate-rise"} rounded-3xl border p-5 shadow-2xl sm:p-6 ${shock ? "border-rose-500/50 bg-rose-950/50" : "border-white/10 bg-slate-900/80"}`}
      >
        <div className="flex items-center justify-between text-xs uppercase tracking-[0.2em]">
          <span className={shock ? "font-bold text-rose-300" : "text-amber-300"}>
            Day {g.day} · {g.phase === "meal" ? "Breakfast & lunch" : shock ? "Emergency" : g.event?.kind === "social" ? "Social" : "Daily life"}
          </span>
          <span className="text-slate-500">Bus {rm(busFare(g))}/day</span>
        </div>

        {g.phase === "meal" ? (
          <>
            <h2 className="mt-3 text-2xl font-bold">What are you eating today?</h2>
            <p className="mt-1 text-sm text-slate-400">Your plan says about {rm(plan.dailyBudget)} a day. Food is the biggest part.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {meals.map((m, i) => (
                <ChoiceButton key={m.label} choice={m} index={i} onPick={() => pick(i)} disabled={false} />
              ))}
            </div>
          </>
        ) : g.event ? (
          <>
            <h2 className="mt-3 text-2xl font-bold">{g.event.title}</h2>
            <p className="mt-2 text-slate-300">{g.event.story}</p>
            {shock && g.event.cost !== undefined && (
              <p className="mt-3 inline-block rounded-full bg-rose-500/20 px-3 py-1 text-sm font-bold text-rose-200">
                Cost: {rm(g.event.cost)} · Fund has {rm(g.fund)}
              </p>
            )}
            {timed && <EventTimer key={eventKey} onExpire={() => pick(0)} />}
            <div className="mt-4 grid gap-3">
              {g.event.choices.map((c, i) => (
                <ChoiceButton key={c.label} choice={c} index={i} onPick={() => pick(i)} disabled={false} />
              ))}
            </div>
          </>
        ) : null}
      </div>

      {/* What just happened */}
      <div className="rounded-2xl bg-slate-900/60 p-4 text-sm">
        {g.lastNote && <p className="mb-2 text-amber-200">{g.lastNote}</p>}
        <ul className="space-y-1 text-slate-400">
          {g.log.slice(0, 4).map((l, i) => (
            <li key={`${i}-${l}`} className={i === 0 ? "text-slate-200" : ""}>
              {l}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
