import type { Color, PieceSymbol } from 'chess.js';
import { PIECE_NAMES } from '@/features/game/wording';

type PieceArtProps = {
  color: Color;
  type: PieceSymbol;
  size?: number;
  /** Spoken name. Left out where the words around it already say what it is. */
  label?: string;
  part?: string;
};

export const artName = (color: Color, type: PieceSymbol) => `${color === 'w' ? 'white' : 'black'}-${PIECE_NAMES[type]}`;

/** A piece in whatever theme surrounds it. The stylesheet picks the picture, so only one theme is ever downloaded. */
export function PieceArt({ color, type, size, label, part }: PieceArtProps) {
  return (
    <span
      className="art"
      data-art={artName(color, type)}
      data-part={part}
      style={size ? { width: size, height: size } : undefined}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    />
  );
}
