"use client";

import { useEffect, useSyncExternalStore } from "react";
import { setSoundOn, soundOn, subscribeSound, unlockSound } from "@/components/sound";

export default function SoundToggle() {
  const on = useSyncExternalStore(subscribeSound, soundOn, () => true);

  // The first tap or key press anywhere turns the audio engine on (a browser rule).
  // Kept for later presses too, because phones pause audio after a call or an app switch.
  useEffect(() => {
    const events = ["pointerdown", "pointerup", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, unlockSound, { capture: true }));
    return () => events.forEach((e) => window.removeEventListener(e, unlockSound, { capture: true }));
  }, []);

  return (
    <button
      type="button"
      aria-label="Sound"
      aria-pressed={on}
      title={on ? "Turn sound off" : "Turn sound on"}
      onClick={() => setSoundOn(!on)}
      className="glass press grid h-[2.875rem] w-[2.875rem] shrink-0 place-items-center rounded-full"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
        {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
      </svg>
    </button>
  );
}
