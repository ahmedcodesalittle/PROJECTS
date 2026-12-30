import type { Color } from 'chess.js';
import { useState } from 'react';
import { useSoundSettings } from '@/lib/sound';
import { ViewSwitch } from '@/features/board/ViewSwitch';
import { Button } from '@/ui/Button';
import { SoundOffIcon, SoundOnIcon, TurnIcon } from '@/ui/icons';
import { opponent } from './result';

type GameControlsProps = {
  names: Record<Color, string>;
  /** Whoever is holding the device: the player, or the side to move when two people share it. */
  side: Color;
  /** Set when the other side is a bot, which answers draw offers itself. */
  botName?: string;
  /** The bot has offered a draw and is waiting. */
  drawOffered: boolean;
  drawRefused: boolean;
  over: boolean;
  onFlip: () => void;
  onResign: (side: Color) => void;
  onOfferToBot: () => void;
  onAgreeDraw: () => void;
  onDeclineDraw: () => void;
};

type Question = { kind: 'draw' | 'resign'; side: Color };

export function GameControls({
  names,
  side,
  botName,
  drawOffered,
  drawRefused,
  over,
  onFlip,
  onResign,
  onOfferToBot,
  onAgreeDraw,
  onDeclineDraw,
}: GameControlsProps) {
  const [question, setQuestion] = useState<Question | null>(null);
  const { muted, toggleMute } = useSoundSettings();

  const asked: Question | null = drawOffered && botName ? { kind: 'draw', side: opponent(side) } : question;

  if (asked && !over) {
    const drawOffer = asked.kind === 'draw';
    const accept = () => {
      if (drawOffer) onAgreeDraw();
      else onResign(asked.side);
      setQuestion(null);
    };
    const decline = () => {
      if (drawOffered) onDeclineDraw();
      setQuestion(null);
    };
    const resignation = botName ? 'Resign this game?' : `${names[asked.side]}, resign this game?`;
    const offer = botName ? `${botName} offers a draw.` : `${names[opponent(asked.side)]}, will you take a draw?`;
    return (
      <div className="controls" role="group" aria-label={drawOffer ? 'Draw offer' : 'Resign'}>
        <p className="mr-auto font-medium">
          {drawOffer ? offer : resignation}
        </p>
        <Button autoFocus={!drawOffered} onClick={decline}>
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
      </Button>
      <Button look="plain" onClick={onFlip} aria-label="Flip the board" title="Flip the board">
        <TurnIcon />
        <span className="flip-word">Flip</span>
      </Button>
      <ViewSwitch />
      {!over && (
        <>
          <Button
            className="ml-auto"
            disabled={drawRefused}
            onClick={() => (botName ? onOfferToBot() : setQuestion({ kind: 'draw', side }))}
          >
            Offer draw
          </Button>
          <Button onClick={() => setQuestion({ kind: 'resign', side })}>Resign</Button>
        </>
      )}
    </div>
  );
}
