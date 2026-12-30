'use client';

import type { Color, Square } from 'chess.js';
import { type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Position, Turn } from '@/features/game/game';
import { createScene } from '@/lib/animation';
import { Cells } from './Cells';
import { LoaderScene } from './LoaderScene';
import { Piece } from './Piece';
import { PromotionPicker } from './PromotionPicker';
import { arrive } from './arrival';
import { showCheckmate, showMove } from './moveScene';
import { squareAtPoint } from './squares';
import { useMoveChoice } from './useMoveChoice';

export const MATE_PAUSE = 300;
const DRAG_THRESHOLD = 5;

export type BoardProps = {
  position: Position;
  facing: Color;
  playable: boolean;
  hurried?: boolean;
  /** Told apart by screen readers when there are two on the page. */
  label?: string;
  onTurn?: (turn: Turn) => void;
  /** Called once the losing king has come to rest. */
  onCheckmateShown?: () => void;
};

type Drag = { from: Square; x: number; y: number; moving: boolean; wasSelected: boolean };

export function Board({ position, facing, playable, hurried = false, label = 'Chessboard', onTurn, onCheckmateShown }: BoardProps) {
  const { chess, moves, pieces, justTaken } = position;
  const droppedByHand = useRef(false);
  const choice = useMoveChoice({
    position,
    playable,
    onTurn: (turn, byHand) => {
      droppedByHand.current = byHand;
      onTurn?.(turn);
    },
  });
  const { selected, targets, matedBy, promoting, movable, pick, goTo, select } = choice;

  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const shownMoves = useRef(moves.length);
  const [scene] = useState(createScene);

  const lastMove = moves.at(-1);
  const checkmateShown = useRef(onCheckmateShown);
  useEffect(() => {
    checkmateShown.current = onCheckmateShown;
  });

  useEffect(() => {
    arrive();
  }, []);

  useLayoutEffect(() => {
    const element = board.current;
    const isNewMove = moves.length === shownMoves.current + 1;
    shownMoves.current = moves.length;
    if (!element) return;

    scene.finish();
    scene.release();
    const move = moves.at(-1);
    let landing = 0;
    if (isNewMove && move) {
      landing = showMove({ scene, board: element, position, move, facing, dropped: droppedByHand.current, hurried });
    }
    droppedByHand.current = false;

    if (!position.chess.isCheckmate()) return;
    // After a reload the king is already down, as the players left it.
    const settled = showCheckmate(scene, element, position, isNewMove ? landing + MATE_PAUSE : 0);
    if (!isNewMove) scene.finish();
    const timer = window.setTimeout(() => checkmateShown.current?.(), isNewMove ? settled : 0);
    return () => window.clearTimeout(timer);
    // Only a new position should replay anything. Turning the board or a ticking clock must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position]);

  function squareUnder(event: PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect();
    return squareAtPoint((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height, facing);
  }

  const heldPiece = () =>
    drag.current && board.current?.querySelector<HTMLElement>(`[data-square="${drag.current.from}"] .piece-upright`);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    const square = squareUnder(event);
    if (!square || !playable || event.button !== 0) return;
    // Your own rook is a target when the king can castle with it.
    if (!movable(square) || targets.has(square)) {
      pick(square);
      return;
    }
    scene.finish();
    drag.current = { from: square, x: event.clientX, y: event.clientY, moving: false, wasSelected: selected === square };
    event.currentTarget.setPointerCapture(event.pointerId);
    select(square);
  }

  function continueDrag(event: PointerEvent<HTMLDivElement>) {
    const held = drag.current;
    const piece = heldPiece();
    if (!held || !piece) return;
    const x = event.clientX - held.x;
    const y = event.clientY - held.y;
    if (!held.moving && Math.hypot(x, y) < DRAG_THRESHOLD) return;
    held.moving = true;
    piece.dataset.held = '';
    // The piece sits inside the turned board, so from Black's side its axes run the other way.
    const direction = facing === 'w' ? 1 : -1;
    piece.style.translate = `${x * direction}px ${y * direction}px`;
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const held = drag.current;
    const piece = heldPiece();
    drag.current = null;
    if (!held) return;

    if (!held.moving) {
      if (held.wasSelected) select(null);
      return;
    }
    const carried = piece?.style.translate;
    if (piece) {
      piece.style.translate = '';
      delete piece.dataset.held;
    }
    const square = event.type === 'pointerup' ? squareUnder(event) : null;
    if (square && targets.has(square)) goTo(held.from, square, true);
    else if (carried) scene.animate(piece, [{ translate: carried }, { translate: '0 0' }], { duration: 160, easing: 'ease-out' });
  }

  return (
    <div className="board-frame" data-facing={facing} data-mated={chess.isCheckmate() || undefined}>
      <div className="board-rim" />
      <Coordinates facing={facing} />
      <div className="board-plane">
        <div
          ref={board}
          className="board"
          onPointerDown={startDrag}
          onPointerMove={continueDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <div className="board-surface" />
          <Cells position={position} choice={choice} facing={facing} label={label} />
          <div className="pieces" aria-hidden="true">
            {justTaken && <Piece key={`taken-${justTaken.id}`} piece={justTaken} taken />}
            {pieces.map((piece) => (
              <Piece
                key={piece.id}
                piece={piece}
                witness={piece.type === 'k' || matedBy.includes(piece.square)}
                justPromoted={Boolean(lastMove?.promotion) && lastMove?.to === piece.square}
              />
            ))}
          </div>
        </div>
      </div>
      <LoaderScene />
      {promoting && (
        <PromotionPicker
          square={promoting.to}
          side={chess.turn()}
          facing={facing}
          onCancel={choice.cancelPromotion}
          onChoose={choice.promote}
        />
      )}
    </div>
  );
}

function Coordinates({ facing }: { facing: Color }) {
  const files = facing === 'w' ? 'abcdefgh' : 'hgfedcba';
  const ranks = facing === 'w' ? '87654321' : '12345678';
  return (
    <div aria-hidden="true" key={facing} className="coordinates">
      <div className="files">
        {[...files].map((file) => (
          <span key={file}>{file}</span>
        ))}
      </div>
      <div className="ranks">
        {[...ranks].map((rank) => (
          <span key={rank}>{rank}</span>
        ))}
      </div>
    </div>
  );
}
