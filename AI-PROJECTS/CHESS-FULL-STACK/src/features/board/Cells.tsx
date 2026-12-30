import { type Color, SQUARES, type Square } from 'chess.js';
import { type KeyboardEvent, useRef, useState } from 'react';
import type { Position } from '@/features/game/game';
import { PIECE_NAMES, SIDE_NAMES } from '@/features/game/wording';
import { neighbour, seatOf } from './squares';
import type { MoveChoice } from './useMoveChoice';

type CellsProps = {
  position: Position;
  choice: MoveChoice;
  facing: Color;
  label: string;
  /** For a board drawn some other way, where these squares are only for the keyboard and screen readers. */
  onFocusSquare?: (square: Square | null) => void;
};

/** The board as a grid of buttons. Pointers are handled by whatever is drawn around or above it. */
export function Cells({ position, choice, facing, label, onFocusSquare }: CellsProps) {
  const { chess, moves } = position;
  const { selected, targets, checked, movable, pick, select } = choice;
  const [cursor, setCursor] = useState<Square>('e2');
  const grid = useRef<HTMLDivElement>(null);
  const lastMove = moves.at(-1);

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') select(null);
    const next = neighbour(cursor, event.key, facing);
    if (!next) return;
    event.preventDefault();
    grid.current?.querySelector<HTMLElement>(`[data-cell="${next}"]`)?.focus();
  }

  function describe(square: Square) {
    const piece = chess.get(square);
    const contents = piece ? `${SIDE_NAMES[piece.color]} ${PIECE_NAMES[piece.type]}` : 'empty';
    const target = targets.get(square);
    const offer = target ? (target.kind === 'castle' ? ', can castle' : ', can move here') : '';
    return `${square}, ${contents}${offer}`;
  }

  return (
    <div ref={grid} role="grid" aria-label={label} className="cells" onKeyDown={handleKey}>
      {Array.from({ length: 8 }, (_, row) => (
        <div role="row" key={row} className="contents">
          {SQUARES.slice(row * 8, row * 8 + 8).map((square) => (
            <button
              key={square}
              role="gridcell"
              aria-label={describe(square)}
              aria-selected={selected === square}
              tabIndex={cursor === square ? 0 : -1}
              className="cell"
              data-cell={square}
              data-shade={(seatOf(square).x + seatOf(square).y) % 2 ? 'dark' : 'light'}
              data-movable={movable(square) || undefined}
              data-selected={selected === square || undefined}
              data-last={square === lastMove?.from || square === lastMove?.to || undefined}
              data-checked={square === checked || undefined}
              data-target={targets.get(square)?.kind}
              onFocus={(event) => {
                setCursor(square);
                onFocusSquare?.(event.currentTarget.matches(':focus-visible') ? square : null);
              }}
              onBlur={() => onFocusSquare?.(null)}
              // A click with no pointer behind it came from a keyboard or a screen reader.
              onClick={(event) => event.detail === 0 && pick(square)}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
