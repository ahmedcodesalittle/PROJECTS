import type { Color, PieceSymbol, Square } from 'chess.js';
import { useEffect, useRef } from 'react';
import { PIECE_NAMES } from '@/features/game/wording';
import { seatOf } from './squares';

const CHOICES: PieceSymbol[] = ['q', 'n', 'r', 'b'];

type PromotionPickerProps = {
  square: Square;
  side: Color;
  facing: Color;
  onChoose: (piece: PieceSymbol) => void;
  onCancel: () => void;
};

export function PromotionPicker({ square, side, facing, onChoose, onCancel }: PromotionPickerProps) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);

  const seat = seatOf(square);
  const column = facing === 'w' ? seat.x : 7 - seat.x;
  const atTop = (facing === 'w') === (seat.y === 0);

  return (
    <div className="absolute inset-0 z-30" onPointerDown={onCancel}>
      <div
        role="dialog"
        aria-label="Promote the pawn to"
        className="promotion"
        style={{ left: `${column * 12.5}%`, [atTop ? 'top' : 'bottom']: 0 }}
        data-from={atTop ? 'top' : 'bottom'}
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.key === 'Escape' && onCancel()}
      >
        {CHOICES.map((piece, index) => (
          <button key={piece} ref={index === 0 ? first : undefined} onClick={() => onChoose(piece)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/pieces/wood/${side === 'w' ? 'white' : 'black'}-${PIECE_NAMES[piece]}.webp`}
              alt={PIECE_NAMES[piece]}
              draggable={false}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
