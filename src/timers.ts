// Kitchen timers started from recipe steps. They live on this phone (saved, so a reload keeps
// them) and keep counting on any screen; the dock at the bottom shows them and rings when one ends.
import { useSyncExternalStore } from 'react';

export interface KitchenTimer {
  id: string;
  /** "Step 3 · 25 min" */
  label: string;
  seconds: number;
  endsAt: number;
  /** Set once it has rung, so it rings once. */
  rang: boolean;
}

const KEY = 'duo-kitchens-timers';
const MAX = 6;

function load(): KitchenTimer[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((t): t is KitchenTimer => !!t && typeof t.id === 'string' && typeof t.endsAt === 'number' && typeof t.seconds === 'number')
      .map((t) => ({ ...t, label: String(t.label ?? ''), rang: t.rang === true }))
      // Anything that ended more than a few hours ago is from another night.
      .filter((t) => t.endsAt > Date.now() - 3 * 3600_000)
      .slice(0, MAX);
  } catch {
    return [];
  }
}

let timers = load();
const listeners = new Set<() => void>();

function commit(next: KitchenTimer[]) {
  timers = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(timers));
  } catch {
    /* private mode: timers last until the app closes */
  }
  listeners.forEach((fn) => fn());
}

export function useTimers(): KitchenTimer[] {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => timers,
  );
}

export const getTimers = () => timers;

/** "Start an 8 min timer for step 1", "Start a 2 min timer for step 3". */
export const startLabel = (label: string, step: number) => `Start ${/^(?:8|11|18)\b|^8\d\b/.test(label) ? 'an' : 'a'} ${label} timer for step ${step}`;

// Step by step shows the timers of the step you're on, so the dock leaves those out.
let onScreen: string[] = [];

export function setOnScreen(labels: string[]) {
  onScreen = labels;
  listeners.forEach((fn) => fn());
}

export function useOnScreen(): string[] {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => onScreen,
  );
}

// ---------- Sound ----------
// iPhones only let a page play sound after a tap, so the context is made when a timer starts.
let audio: AudioContext | null = null;

function wakeAudio() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null;
  }
}

/** Three soft double-chimes. */
function chime() {
  const ctx = audio;
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const t0 = ctx.currentTime + 0.05;
  for (let i = 0; i < 6; i++) {
    const at = t0 + Math.floor(i / 2) * 0.9 + (i % 2) * 0.22;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = i % 2 ? 1046.5 : 784; // G5 then C6
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.55);
  }
}

async function notify(label: string) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.showNotification('Timer done', { body: label, tag: 'duo-timer', icon: './icon-192.png' });
  } catch {
    /* the dock still shows it */
  }
}

// ---------- Actions ----------

export function startTimer(label: string, seconds: number) {
  wakeAudio();
  const t: KitchenTimer = { id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, label, seconds, endsAt: Date.now() + seconds * 1000, rang: false };
  commit([...timers.filter((x) => !(x.rang && x.label === label)), t].slice(-MAX));
}

export function cancelTimer(id: string) {
  commit(timers.filter((t) => t.id !== id));
}

/** One more minute, from now if it has already rung. */
export function addMinute(id: string) {
  wakeAudio();
  commit(timers.map((t) => (t.id === id ? { ...t, endsAt: Math.max(t.endsAt, Date.now()) + 60_000, rang: false } : t)));
}

/** Rings any timer that has just ended. Returns the labels that rang. */
export function ringDue(now = Date.now()): string[] {
  const due = timers.filter((t) => !t.rang && t.endsAt <= now);
  if (!due.length) return [];
  commit(timers.map((t) => (due.includes(t) ? { ...t, rang: true } : t)));
  chime();
  try {
    navigator.vibrate?.([300, 150, 300, 150, 300]);
  } catch {
    /* no vibration on iPhone */
  }
  for (const t of due) void notify(t.label);
  return due.map((t) => t.label);
}

export const anyRunning = (list: KitchenTimer[]) => list.some((t) => !t.rang);
