import type { PieceSymbol } from 'chess.js';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { FIRST_LOOK, type Look, SETTINGS_KEY } from './look';

type Settings = Look & {
  /** Shown instead of "You". Empty until the player gives one. */
  name: string;
  favourite: PieceSymbol;
  readAloud: boolean;
};

export const useSettings = create<Settings & { change: (changes: Partial<Settings>) => void }>()(
  persist(
    (set) => ({
      ...FIRST_LOOK,
      name: '',
      favourite: 'n',
      readAloud: false,
      change: (changes) => set(changes),
    }),
    { name: SETTINGS_KEY },
  ),
);

const never = () => () => {};

/** False on the server and for the first render, when saved settings are not known yet. */
export const useSettled = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
