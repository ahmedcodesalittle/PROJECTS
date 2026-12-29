'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Board } from '@/features/board/Board';
import { arrive } from '@/features/board/arrival';
import { unlockSoundOnFirstTouch } from '@/lib/sound';
import { SetupPanel } from './SetupPanel';
import { type GameOptions, type Turn, openingPosition } from './game';
import { useGame } from './gameStore';

/** Long enough to watch the first move land before the page changes around it. */
const FIRST_MOVE = 420;

export function HomeScreen() {
  const router = useRouter();
  const { begin, move } = useGame.getState();
  const [position, setPosition] = useState(openingPosition);
  const [options, setOptions] = useState<GameOptions>({ names: { w: '', b: '' }, minutes: 10, turnBoard: true });
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    arrive();
    return unlockSoundOnFirstTouch();
  }, []);

  function start(firstTurn?: Turn) {
    if (leaving) return;
    setLeaving(true);
    const names = { w: options.names.w.trim() || 'White', b: options.names.b.trim() || 'Black' };
    const id = begin({ ...options, names });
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
        <Board position={position} facing="w" playable={!leaving} onTurn={start} />
      </div>
      <div className="table-side">
        <SetupPanel options={options} onChange={setOptions} onStart={() => start()} />
      </div>
    </main>
  );
}
