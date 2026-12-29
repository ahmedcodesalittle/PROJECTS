import type { TrackedPiece } from '@/features/game/pieces';
import { PIECE_NAMES } from '@/features/game/wording';
import { seatOf, seatTransform } from './squares';

const art = (color: string, type: TrackedPiece['type']) =>
  `/pieces/wood/${color === 'w' ? 'white' : 'black'}-${PIECE_NAMES[type]}.webp`;

type PieceProps = {
  piece: TrackedPiece;
  /** Shown only while it is being knocked off the board. */
  taken?: boolean;
  /** Promoted on the move being shown, so the pawn needs to be on hand for the swap. */
  justPromoted?: boolean;
  /** Stays bright at checkmate: the kings and whatever gave the final check. */
  witness?: boolean;
};

export function Piece({ piece, taken = false, justPromoted = false, witness = false }: PieceProps) {
  return (
    <div
      className="piece"
      data-piece={piece.id}
      data-square={taken ? undefined : piece.square}
      data-taken={taken || undefined}
      data-witness={witness || undefined}
      style={{ transform: seatTransform(seatOf(piece.square)) }}
    >
      <div className="piece-upright">
        {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed, and there are 32 of them */}
        <img src={`/pieces/shadows/${PIECE_NAMES[piece.type]}.webp`} alt="" data-part="shadow" draggable={false} />
        {justPromoted && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={art(piece.color, 'p')} alt="" data-part="former-pawn" draggable={false} />
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={art(piece.color, piece.type)} alt="" data-part="body" draggable={false} />
      </div>
    </div>
  );
}
