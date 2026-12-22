"use client";

import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";

const OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "Bright" },
  { value: "dark", label: "Dark" },
];

// The data-theme attribute on <html> is the source of truth (set in app/layout.tsx before paint).
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const current = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

function apply(theme: Theme) {
  if (theme === current()) return;
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Storage is blocked: the theme still changes for this visit.
  }
  const set = () => {
    document.documentElement.dataset.theme = theme;
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !document.startViewTransition) set();
  else document.startViewTransition(set); // cross-fade between the two themes
}

export default function ThemeToggle() {
  const theme = useSyncExternalStore<Theme>(subscribe, current, () => "light");
  return (
    <div role="group" aria-label="Theme" className="glass flex shrink-0 rounded-full p-1">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={theme === o.value}
          onClick={() => apply(o.value)}
          className={`press min-h-9 rounded-full px-3 text-sm sm:px-4 font-semibold ${
            theme === o.value ? "bg-action text-action-ink" : "text-ink hover:bg-well"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
