import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Theme } from '@/features/settings/look';

type Tune = 'win' | 'lose';
type Knock = 'move' | 'check' | 'checkmate';
export type SoundName = Tune | `${Theme}-${Knock}`;

const TUNES: SoundName[] = ['win', 'lose'];
const soundsOf = (theme: Theme): SoundName[] => [`${theme}-move`, `${theme}-check`, `${theme}-checkmate`];

type SoundSettings = {
  muted: boolean;
  volume: number;
  toggleMute: () => void;
  setVolume: (volume: number) => void;
};

export const useSoundSettings = create<SoundSettings>()(
  persist(
    (set) => ({
      muted: false,
      volume: 0.8,
      toggleMute: () => set((settings) => ({ muted: !settings.muted })),
      setVolume: (volume) => set({ volume }),
    }),
    { name: 'sideline:sound', partialize: ({ muted, volume }) => ({ muted, volume }) },
  ),
);

let context: AudioContext | null = null;
const buffers = new Map<SoundName, AudioBuffer>();
let wanted: SoundName[] = [];

/** Asks for a theme's sounds. They load at once if the browser allows sound yet, and otherwise when it does. */
export function prepareSounds(theme: Theme): Promise<unknown> {
  wanted = [...TUNES, ...soundsOf(theme)];
  return Promise.all(wanted.map(load));
}

/** Browsers only allow sound after a tap or key press, so nothing is fetched until the first one. */
export function unlockSoundOnFirstTouch(): () => void {
  const events = ['pointerdown', 'pointerup', 'keydown'] as const;
  const stopListening = () => events.forEach((event) => window.removeEventListener(event, unlock));

  async function unlock() {
    context ??= new AudioContext();
    if (context.state !== 'running') await context.resume().catch(() => {});
    if (context.state !== 'running') return;
    stopListening();
    await Promise.all(wanted.map(load));
  }

  events.forEach((event) => window.addEventListener(event, unlock));
  return stopListening;
}

async function load(name: SoundName) {
  if (!context || buffers.has(name)) return;
  try {
    const response = await fetch(`/sounds/${name}.mp3`);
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
  // Knocks sound better slightly varied. A tune does not.
  source.playbackRate.value = TUNES.includes(name) ? rate : rate * (0.97 + Math.random() * 0.06);
  const level = context.createGain();
  level.gain.value = volume * gain;
  source.connect(level).connect(context.destination);
  source.start(context.currentTime + Math.max(0, delay) / 1000);
  return () => source.stop();
}
