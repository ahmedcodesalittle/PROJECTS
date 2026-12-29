import type { Color } from 'chess.js';
import { Board } from '@/features/board/Board';
import type { Position } from '@/features/game/game';
import { WORTH } from '@/features/game/pieces';
import { chancesOf } from '@/features/game/wording';

export type Side = { title: string; position: Position; chance: number | null };

type CompareProps = { sides: [Side, Side]; facing: Color; whose: { color: Color; name: string } };

function materialFor({ pieces }: Position, color: Color): string {
  const lead = pieces.reduce((sum, piece) => sum + (piece.color === color ? WORTH[piece.type] : -WORTH[piece.type]), 0);
  if (lead === 0) return 'Level';
  return lead > 0 ? `${lead} up` : `${-lead} down`;
}

/** The game and a what-if at the same move, next to each other. */
export function Compare({ sides, facing, whose }: CompareProps) {
  return (
    <div className="compare">
      {sides.map(({ title, position, chance }) => (
        <section key={title} className="compare-side" aria-label={title}>
          <h2 className="truncate font-medium">{title}</h2>
          <Board position={position} facing={facing} playable={false} label={`${title}, board`} />
          <dl>
            <div>
              <dt>Material</dt>
              <dd>{materialFor(position, whose.color)}</dd>
            </div>
            <div>
              <dt>{chancesOf(whose.name)}</dt>
              <dd>{chance === null ? '...' : `${Math.round(chance)}%`}</dd>
            </div>
          </dl>
        </section>
      ))}
    </div>
  );
}
