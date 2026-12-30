'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Board } from '@/features/board/Board';
import { useSettings, useSettled } from '@/features/settings/settings';
import { useOwner } from '@/lib/owner';
import { unlockSoundOnFirstTouch } from '@/lib/sound';
import { SetupPanel } from './SetupPanel';
import { type Turn, openingPosition } from './game';
import { useGame } from './gameStore';
import { FIRST_SETUP, allowed, optionsFrom } from './setup';

/** Long enough to watch the first move land before the page changes around it. */
const FIRST_MOVE = 420;

export function HomeScreen() {
  const router = useRouter();
  const { begin, move } = useGame.getState();
  const [position, setPosition] = useState(openingPosition);
  const [chosen, setSetup] = useState(FIRST_SETUP);
  const setup = allowed(chosen, useOwner() !== null);
  const [leaving, setLeaving] = useState(false);
  const ownName = useSettings((settings) => settings.name);
  const settled = useSettled();

  const facing = setup.against === 'character' && setup.side === 'b' ? 'b' : 'w';

  useEffect(() => {
    return unlockSoundOnFirstTouch();
  }, []);

  function start(firstTurn?: Turn) {
    if (leaving) return;
    setLeaving(true);
    // Moving a white piece settles the question of who plays White.
    const id = begin(optionsFrom(firstTurn ? { ...setup, side: 'w' } : setup, Math.random, ownName.trim()));
    if (firstTurn && move(firstTurn)) {
      const { position: moved } = useGame.getState();
      if (moved) setPosition(moved);
      window.setTimeout(() => router.push(`/play/${id}`), FIRST_MOVE);
    } else {
      router.push(`/play/${id}`);
    }
  }

  return (
    <main className="table-layout">
      <div className="table-board">
        <Board position={position} facing={facing} playable={!leaving && facing === 'w'} onTurn={start} />
      </div>
      <div className="table-side">
        <SetupPanel whiteIs={(settled && ownName.trim()) || 'White'} setup={setup} onChange={setSetup} onStart={() => start()} />
      </div>
    </main>
  );
}
