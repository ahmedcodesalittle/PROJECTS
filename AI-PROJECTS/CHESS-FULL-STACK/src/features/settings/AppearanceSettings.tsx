'use client';

import { useMemo } from 'react';
import { BoardView } from '@/features/board/BoardView';
import { positionAfter } from '@/features/game/game';
import { Choices } from '@/ui/Choices';
import { ThemeChoice } from './ThemeChoice';
import type { Coordinates, Look, View } from './look';
import { useSettings, useSettled } from './settings';

const MODES: { label: string; value: Look['mode'] }[] = [
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
  { label: 'Match my device', value: 'device' },
];

const VIEWS: { label: string; value: View }[] = [
  { label: '2D', value: '2d' },
  { label: '3D', value: '3d' },
];

const COORDINATES: { label: string; value: Coordinates }[] = [
  { label: 'Outside', value: 'outside' },
  { label: 'Inside', value: 'inside' },
  { label: 'Off', value: 'off' },
];

export function AppearanceSettings() {
  return useSettled() ? <AppearanceForm /> : null;
}

/** Everything here takes effect as it is chosen. The board at the end is the player's own, so it shows the result. */
function AppearanceForm() {
  const { theme, mode, view, coordinates, change } = useSettings();
  const position = useMemo(
    () =>
      positionAfter([
        { from: 'e2', to: 'e4' },
        { from: 'e7', to: 'e5' },
        { from: 'g1', to: 'f3' },
        { from: 'b8', to: 'c6' },
        { from: 'f1', to: 'b5' },
      ]),
    [],
  );
  return (
    <>
      <h2>Appearance</h2>
      <ThemeChoice value={theme} onChange={(picked) => change({ theme: picked })} />
      <Choices legend="Light or dark" options={MODES} value={mode} onChange={(picked) => change({ mode: picked })} />
      <div className="grid gap-8 sm:grid-cols-2">
        <Choices legend="View" options={VIEWS} value={view} onChange={(picked) => change({ view: picked })} />
        <Choices
          legend="Coordinates"
          options={COORDINATES}
          value={coordinates}
          onChange={(picked) => change({ coordinates: picked })}
        />
      </div>
      <div className="board-preview">
        <BoardView position={position} facing="w" playable={false} label="Your board" />
      </div>
    </>
  );
}
