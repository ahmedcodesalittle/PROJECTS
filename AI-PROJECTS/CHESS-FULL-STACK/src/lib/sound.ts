import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type SoundName = 'move' | 'check' | 'checkmate' | 'win' | 'lose';

const FILES: Record<SoundName, string> = {
  move: '/sounds/wood-move.mp3',
  check: '/sounds/wood-check.mp3',
  checkmate: '/sounds/wood-checkmate.mp3',
  win: '/sounds/win.mp3',
  lose: '/sounds/lose.mp3',
};

type SoundSettings = { muted: boolean; volume: number; toggleMute: () => void };

export const useSoundSettings = create<SoundSettings>()(
  persist(
    (set) => ({
      muted: false,
      volume: 0.8,
      toggleMute: () => set((settings) => ({ muted: !settings.muted })),
    }),
    { name: 'sideline:sound', partialize: ({ muted, volume }) => ({ muted, volume }) },
  ),
);

let context: AudioContext | null = null;
/** Knocks sound better slightly varied. A tune does not. */
const TUNES: SoundName[] = ['win', 'lose'];

const buffers = new Map<SoundName, AudioBuffer>();

/** Browsers only allow sound after a tap or key press, so nothing is fetched until the first one. */
export function unlockSoundOnFirstTouch(): () => void {
  const events = ['pointerdown', 'pointerup', 'keydown'] as const;
  const stopListening = () => events.forEach((event) => window.removeEventListener(event, unlock));

  async function unlock() {
    context ??= new AudioContext();
    if (context.state !== 'running') await context.resume().catch(() => {});
    if (context.state !== 'running') return;
    stopListening();
    await Promise.all(Object.entries(FILES).map(([name, url]) => load(name as SoundName, url)));
  }

  events.forEach((event) => window.addEventListener(event, unlock));
  return stopListening;
}

async function load(name: SoundName, url: string) {
  if (!context || buffers.has(name)) return;
  try {
    const response = await fetch(url);
    buffers.set(name, await context.decodeAudioData(await response.arrayBuffer()));
  } catch {
    // A missing sound should never get in the way of a game.
  }
}

/** Plays after `delay` milliseconds and returns a function that silences it. */
export function playSound(name: SoundName, { delay = 0, rate = 1, gain = 1 } = {}): () => void {
  const { muted, volume } = useSoundSettings.getState();
  const buffer = buffers.get(name);
  if (muted || !context || !buffer) return () => {};

  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = TUNES.includes(name) ? rate : rate * (0.97 + Math.random() * 0.06);
  const level = context.createGain();
  level.gain.value = volume * gain;
  source.connect(level).connect(context.destination);
  source.start(context.currentTime + Math.max(0, delay) / 1000);
  return () => source.stop();
}
