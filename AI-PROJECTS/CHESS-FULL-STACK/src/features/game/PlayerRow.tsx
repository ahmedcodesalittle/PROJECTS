import type { Color } from 'chess.js';
import { Portrait } from '@/features/bots/Portrait';
import type { BotId } from '@/features/bots/roster';
import { type Clock, LOW_TIME, clockFace, timeLeft } from './clock';
import { type TrackedPiece, WORTH } from './pieces';
import { PIECE_NAMES } from './wording';

const total = (pieces: TrackedPiece[], color: Color) =>
  pieces.filter((piece) => piece.color === color).reduce((sum, piece) => sum + WORTH[piece.type], 0);

type PlayerRowProps = {
  side: Color;
  name: string;
  bot?: BotId;
  pieces: TrackedPiece[];
  taken: TrackedPiece[];
  toMove: boolean;
  clock: Clock | null;
  now: number;
};

export function PlayerRow({ side, name, bot, pieces, taken, toMove, clock, now }: PlayerRowProps) {
  const other = side === 'w' ? 'b' : 'w';
  const captured = taken
    .filter((piece) => piece.color === other)
    .sort((a, b) => WORTH[b.type] - WORTH[a.type] || a.type.localeCompare(b.type));
  const ahead = total(pieces, side) - total(pieces, other);
  const left = clock && timeLeft(clock, side, now);
  const [minutes, seconds] = clockFace(left ?? 0).split(':');

  return (
    <div className="player" data-to-move={toMove || undefined}>
      {bot && <Portrait bot={bot} size={52} />}
      <div className="mr-auto min-w-0">
        <p className="truncate font-medium">
          {name}
          {toMove && <span className="sr-only">, to move</span>}
        </p>
        <div className="captured">
          {captured.map((piece, index) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={piece.id}
              src={`/pieces/wood/${other === 'w' ? 'white' : 'black'}-${PIECE_NAMES[piece.type]}.webp`}
              alt={PIECE_NAMES[piece.type]}
              data-same={captured[index - 1]?.type === piece.type || undefined}
            />
          ))}
          {ahead > 0 && <span className="tabular">+{ahead}</span>}
        </div>
      </div>
      {left !== null && (
        <time className="clock tabular" data-low={left < LOW_TIME || undefined} role="timer" aria-label={`${name}'s clock`}>
          {minutes}
          <span className="colon">:</span>
          {seconds}
        </time>
      )}
    </div>
  );
}
