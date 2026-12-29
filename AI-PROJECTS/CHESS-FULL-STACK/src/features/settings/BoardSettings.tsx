'use client';

import { useMemo, useState } from 'react';
import { Board } from '@/features/board/Board';
import { positionAfter } from '@/features/game/game';
import { Button } from '@/ui/Button';
import { Choices } from '@/ui/Choices';
import { ThemeChoice } from './ThemeChoice';
import type { Coordinates, Look } from './look';
import { useSettings, useSettled } from './settings';
import { usePageMode } from './usePageMode';

const COORDINATES: { label: string; value: Coordinates }[] = [
  { label: 'Outside', value: 'outside' },
  { label: 'Inside', value: 'inside' },
  { label: 'Off', value: 'off' },
];

export function BoardSettings() {
  return useSettled() ? <BoardForm /> : null;
}

function BoardForm() {
  const { theme, coordinates, change } = useSettings();
  const mode = usePageMode();
  const [draft, setDraft] = useState<Pick<Look, 'theme' | 'coordinates'>>({ theme, coordinates });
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
  const changed = draft.theme !== theme || draft.coordinates !== coordinates;

  return (
    <form
      className="flex flex-col gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        change(draft);
      }}
    >
      <h2>Board and pieces</h2>
      <ThemeChoice value={draft.theme} mode={mode} onChange={(picked) => setDraft({ ...draft, theme: picked })} />
      <Choices
        legend="Coordinates"
        options={COORDINATES}
        value={draft.coordinates}
        onChange={(picked) => setDraft({ ...draft, coordinates: picked })}
      />
      <div>
        <p className="mb-2 font-medium">Preview</p>
        <div className="board-preview" data-theme={draft.theme} data-mode={mode} data-coordinates={draft.coordinates}>
          <Board position={position} facing="w" playable={false} label="Preview" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button look="filled" type="submit" disabled={!changed}>
          Use this board
        </Button>
        <p className="text-muted" aria-live="polite">
          {changed ? 'Not saved yet.' : 'This is the board you play on.'}
        </p>
      </div>
    </form>
  );
}
