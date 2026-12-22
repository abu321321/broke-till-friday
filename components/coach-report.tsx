"use client";

import { useEffect, useState } from "react";
import type { CoachReport as Report } from "@/app/api/coach/route";
import type { Game } from "@/lib/engine";

// End-of-month review by the AI Coach. Asks once per finished run.

export default function CoachReport({ g }: { g: Game }) {
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        place: g.place,
        status: g.status,
        day: g.day,
        money: g.money,
        fund: g.fund,
        savings: g.savings,
        stress: g.stress,
        energy: g.energy,
        allowance: g.allowance,
        dailyBudget: g.dailyBudget,
        spent: g.spent,
        picks: g.picks,
        log: g.log,
      }),
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: Report) => setReport(d))
      .catch((err: Error) => {
        if (err.name !== "AbortError") setFailed(true);
      });
    return () => ctrl.abort();
    // One review per finished run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.runId]);

  if (failed) return null;

  return (
    <section className="mt-6 rounded-2xl border border-line bg-well p-5" aria-live="polite">
      <h3 className="text-xl font-bold">Your coach&apos;s review</h3>
      {!report ? (
        <p className="mt-2 flex items-center gap-3 text-soft">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          Reading your month, choice by choice…
        </p>
      ) : (
        <div className="mt-2 space-y-4">
          <p className="text-lg">{report.verdict}</p>
          {report.wins.length > 0 && (
            <div>
              <p className="font-semibold text-good">What went well</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {report.wins.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {report.mistakes.length > 0 && (
            <div>
              <p className="font-semibold text-bad">What cost you</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {report.mistakes.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <p className="font-semibold">For your real month</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {report.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-soft">{report.source === "ai" ? "Written by the AI coach from your choices." : "Quick review (the AI coach is busy right now)."}</p>
        </div>
      )}
    </section>
  );
}
