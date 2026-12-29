import type { TrackedPiece } from '@/features/game/pieces';
import { PIECE_NAMES } from '@/features/game/wording';
import { PieceArt } from '@/ui/PieceArt';
import { seatOf, seatTransform } from './squares';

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
        <span className="art" data-art={`shadow-${PIECE_NAMES[piece.type]}`} data-part="shadow" />
        {justPromoted && <PieceArt color={piece.color} type="p" part="former-pawn" />}
        <PieceArt color={piece.color} type={piece.type} part="body" />
      </div>
    </div>
  );
}
