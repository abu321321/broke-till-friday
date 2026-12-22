// Every sound is made here with Web Audio: no files to load, nothing to license.

export type SoundName = "tap" | "spend" | "earn" | "page" | "tick" | "emergency" | "win" | "lose";

const VOLUME = 0.85;
const STORAGE_KEY = "sound";
const listeners = new Set<() => void>();

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let on: boolean | null = null; // null until storage has been read

export function soundOn(): boolean {
  if (on === null) {
    try {
      on = localStorage.getItem(STORAGE_KEY) !== "off";
    } catch {
      on = true;
    }
  }
  return on;
}

export function setSoundOn(next: boolean) {
  on = next;
  try {
    localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
  } catch {
    // Storage is blocked: the choice still holds for this visit.
  }
  // Silences anything still ringing, without a click.
  if (ctx && master) master.gain.setTargetAtTime(next ? VOLUME : 0, ctx.currentTime, 0.015);
  if (next) {
    unlockSound(); // called from the button press, so the browser allows it
    play("tap");
  }
  listeners.forEach((l) => l());
}

export function subscribeSound(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** Browsers keep audio off until the player taps or presses a key, so call this from that event. */
export function unlockSound() {
  if (!soundOn()) return;
  if (!ctx) {
    if (typeof AudioContext === "undefined") return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = VOLUME;
    master.connect(ctx.destination);
  }
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
}

type Note = { hz: number; at?: number; length: number; level: number; type?: OscillatorType; slideTo?: number };

function note(c: AudioContext, out: AudioNode, start: number, n: Note) {
  const t = start + (n.at ?? 0);
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = n.type ?? "sine";
  osc.frequency.setValueAtTime(n.hz, t);
  if (n.slideTo) osc.frequency.exponentialRampToValueAtTime(n.slideTo, t + n.length);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(n.level, t + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t + n.length);
  osc.connect(env).connect(out);
  osc.start(t);
  osc.stop(t + n.length + 0.02);
}

/** A short brush of filtered noise: paper turning. */
function paper(c: AudioContext, out: AudioNode, t: number) {
  const length = 0.16;
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(1400, t);
  filter.frequency.exponentialRampToValueAtTime(4200, t + length);
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.22, t + 0.05);
  env.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter).connect(env).connect(out);
  src.start(t);
}

const NOTES: Record<Exclude<SoundName, "page">, Note[]> = {
  tap: [{ hz: 1150, slideTo: 700, length: 0.05, level: 0.16 }],
  spend: [
    { hz: 2093, length: 0.14, level: 0.14, type: "triangle" },
    { hz: 2794, at: 0.06, length: 0.26, level: 0.12, type: "triangle" },
  ],
  earn: [
    { hz: 659, length: 0.16, level: 0.24 },
    { hz: 988, at: 0.1, length: 0.32, level: 0.24 },
  ],
  tick: [{ hz: 880, length: 0.045, level: 0.16, type: "triangle" }],
  emergency: [
    { hz: 311, length: 0.3, level: 0.4, type: "triangle" },
    { hz: 233, at: 0.26, length: 0.55, level: 0.4, type: "triangle" },
  ],
  win: [
    { hz: 523, length: 0.22, level: 0.26 },
    { hz: 659, at: 0.13, length: 0.22, level: 0.26 },
    { hz: 784, at: 0.26, length: 0.22, level: 0.26 },
    { hz: 1047, at: 0.39, length: 0.75, level: 0.3 },
  ],
  lose: [
    { hz: 392, length: 0.4, level: 0.3 },
    { hz: 330, at: 0.3, length: 0.4, level: 0.3 },
    { hz: 247, at: 0.6, length: 0.9, level: 0.3 },
  ],
};

/** Play one sound, `delay` seconds from now. Does nothing when sound is off or still locked. */
export function play(name: SoundName, delay = 0) {
  if (!soundOn() || !ctx || !master) return;
  if (name === "tick" && ctx.state !== "running") return; // paused by the phone: no burst of ticks later
  // After an unlock tap the context can still be starting; notes queued now play as soon as it runs.
  const t = ctx.currentTime + 0.005 + delay;
  if (name === "page") return paper(ctx, master, t);
  for (const n of NOTES[name]) note(ctx, master, t, n);
}
