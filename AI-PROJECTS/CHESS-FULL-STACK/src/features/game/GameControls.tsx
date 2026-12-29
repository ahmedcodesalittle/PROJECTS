import type { Color } from 'chess.js';
import { useState } from 'react';
import { useSoundSettings } from '@/lib/sound';
import { Button } from '@/ui/Button';
import { SoundOffIcon, SoundOnIcon, TurnIcon } from '@/ui/icons';
import { opponent } from './result';

type GameControlsProps = {
  names: Record<Color, string>;
  side: Color;
  over: boolean;
  onFlip: () => void;
  onResign: (side: Color) => void;
  onDraw: () => void;
};

type Question = { kind: 'draw' | 'resign'; side: Color };

export function GameControls({ names, side, over, onFlip, onResign, onDraw }: GameControlsProps) {
  const [question, setQuestion] = useState<Question | null>(null);
  const { muted, toggleMute } = useSoundSettings();

  if (question && !over) {
    const drawOffer = question.kind === 'draw';
    const accept = () => {
      if (drawOffer) onDraw();
      else onResign(question.side);
      setQuestion(null);
    };
    return (
      <div className="controls" role="group" aria-label={drawOffer ? 'Draw offer' : 'Resign'}>
        <p className="mr-auto font-medium">
          {drawOffer
            ? `${names[opponent(question.side)]}, will you take a draw?`
            : `${names[question.side]}, resign this game?`}
        </p>
        <Button autoFocus onClick={() => setQuestion(null)}>
          {drawOffer ? 'Decline' : 'Keep playing'}
        </Button>
        <Button look="filled" onClick={accept}>
          {drawOffer ? 'Accept' : 'Resign'}
        </Button>
      </div>
    );
  }

  return (
    <div className="controls">
      <Button look="plain" onClick={toggleMute} aria-label={muted ? 'Turn sound on' : 'Mute'} title="Mute or unmute (M)">
        {muted ? <SoundOffIcon /> : <SoundOnIcon />}
        <span className="max-[460px]:hidden">{muted ? 'Muted' : 'Sound'}</span>
      </Button>
      <Button look="plain" onClick={onFlip}>
        <TurnIcon />
        Flip
      </Button>
      {!over && (
        <>
          <Button className="ml-auto" onClick={() => setQuestion({ kind: 'draw', side })}>
            Offer draw
          </Button>
          <Button onClick={() => setQuestion({ kind: 'resign', side })}>Resign</Button>
        </>
      )}
    </div>
  );
}
