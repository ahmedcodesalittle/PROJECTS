import type { PieceSymbol, Square } from 'chess.js';
import { useState } from 'react';
import type { Position, Turn } from '@/features/game/game';
import { castlingRook } from '@/features/game/pieces';

/** What choosing a square would do, and where the piece would really end up. */
export type Target = { kind: 'move' | 'capture' | 'castle'; to: Square };

function targetsFrom({ chess }: Position, from: Square): Map<Square, Target> {
  const targets = new Map<Square, Target>();
  for (const move of chess.moves({ square: from, verbose: true })) {
    const rook = castlingRook(move);
    const target: Target = { kind: rook ? 'castle' : move.captured ? 'capture' : 'move', to: move.to };
    targets.set(move.to, target);
    if (rook) targets.set(rook.from, target);
  }
  return targets;
}

type MoveChoiceOptions = {
  position: Position;
  playable: boolean;
  onTurn: (turn: Turn, byHand: boolean) => void;
};

export type MoveChoice = ReturnType<typeof useMoveChoice>;

/** Choosing a piece, then where it goes. The flat board and the 3D one share this, so they play by the same rules. */
export function useMoveChoice({ position, playable, onTurn }: MoveChoiceOptions) {
  const { chess, pieces } = position;
  const [picked, select] = useState<Square | null>(null);
  const [promoting, setPromoting] = useState<{ from: Square; to: Square } | null>(null);

  const side = chess.turn();
  const checked = chess.isCheck() ? pieces.find((piece) => piece.type === 'k' && piece.color === side)?.square : null;
  const matedBy = chess.isCheckmate() && checked ? chess.attackers(checked, side === 'w' ? 'b' : 'w') : [];
  const movable = (square: Square) => playable && chess.get(square)?.color === side;
  // The position can change underneath a choice, for example when stepping through a review.
  const selected = picked && movable(picked) ? picked : null;
  const targets = selected ? targetsFrom(position, selected) : new Map<Square, Target>();

  function goTo(from: Square, chosen: Square, byHand = false) {
    const to = targets.get(chosen)?.to ?? chosen;
    select(null);
    const needsChoice = chess.moves({ square: from, verbose: true }).some((move) => move.to === to && move.promotion);
    if (needsChoice) setPromoting({ from, to });
    else onTurn({ from, to }, byHand);
  }

  function pick(square: Square) {
    if (!playable) return;
    if (selected && targets.has(square)) goTo(selected, square);
    else select(movable(square) && square !== selected ? square : null);
  }

  return {
    selected,
    targets,
    checked,
    matedBy,
    promoting,
    movable,
    select,
    pick,
    goTo,
    promote(promotion: PieceSymbol) {
      setPromoting(null);
      if (promoting) onTurn({ ...promoting, promotion }, false);
    },
    cancelPromotion: () => setPromoting(null),
  };
}
