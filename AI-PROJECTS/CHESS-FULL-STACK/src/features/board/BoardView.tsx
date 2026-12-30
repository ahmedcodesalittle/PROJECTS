'use client';

import { type ComponentType, useEffect, useState } from 'react';
import { useSettings, useSettled } from '@/features/settings/settings';
import { Button } from '@/ui/Button';
import type { Board3D as Board3DComponent } from '../board3d/Board3D';
import { Board, type BoardProps } from './Board';
import { arrive } from './arrival';

type Trouble = 'missing' | 'failed' | 'slow' | 'lost';

const EXPLAINED: Record<Trouble, string> = {
  missing: 'This browser can’t draw in 3D, so here is the 2D board.',
  failed: 'The 3D board didn’t load. Check your connection and try again.',
  slow: 'The 3D board ran slowly on this device, so here is the 2D one.',
  lost: 'The 3D board stopped working, so here is the 2D one.',
};

/** As long as the fade in the stylesheet. */
const FADE = 180;

function canDraw3D(): boolean {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2');
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(context);
}

/**
 * The player's board, flat or in the round. The flat one is always there first. The 3D one, and everything it needs,
 * is only fetched once somebody asks for it, and takes over from directly above.
 */
export function BoardView(props: BoardProps) {
  const { view, change } = useSettings();
  const wants3D = useSettled() && view === '3d';
  const [Board3D, setBoard3D] = useState<ComponentType<Parameters<typeof Board3DComponent>[0]> | null>(null);
  const [stage, setStage] = useState<'flat' | 'fading' | 'solid'>('flat');
  const [trouble, setTrouble] = useState<Trouble | null>(null);

  function giveUp(why: Trouble) {
    setTrouble(why);
    setStage('flat');
    change({ view: '2d' });
  }

  useEffect(() => {
    if (!wants3D || Board3D) return;
    let wanted = true;
    const load = async () => {
      if (!canDraw3D()) throw new Error('missing');
      const [loaded] = await Promise.all([import('../board3d/Board3D'), arrive()]);
      if (wanted) setBoard3D(() => loaded.Board3D);
    };
    load().catch((error: unknown) => {
      if (wanted) giveUp(error instanceof Error && error.message === 'missing' ? 'missing' : 'failed');
    });
    return () => {
      wanted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wants3D, Board3D]);

  useEffect(() => {
    if (stage !== 'fading') return;
    const timer = window.setTimeout(() => setStage('solid'), FADE);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const mounted = Board3D && (wants3D || stage !== 'flat');
  return (
    <div className="board-view" data-stage={stage}>
      {stage !== 'solid' && <Board {...props} />}
      {mounted && (
        <Board3D
          {...props}
          leaving={!wants3D}
          onReady={() => setStage('fading')}
          onLeft={() => setStage('flat')}
          onGiveUp={giveUp}
        />
      )}
      {trouble && !wants3D && (
        <div className="board-note" role="status">
          <p>{EXPLAINED[trouble]}</p>
          <Button look="plain" onClick={() => setTrouble(null)}>
            Close
          </Button>
        </div>
      )}
    </div>
  );
}
