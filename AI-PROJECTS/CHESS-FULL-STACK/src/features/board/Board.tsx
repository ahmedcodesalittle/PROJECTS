'use client';

import { type Color, type PieceSymbol, SQUARES, type Square } from 'chess.js';
import { type KeyboardEvent, type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Position, Turn } from '@/features/game/game';
import { castlingRook } from '@/features/game/pieces';
import { PIECE_NAMES, SIDE_NAMES } from '@/features/game/wording';
import { createScene } from '@/lib/animation';
import { LoaderScene } from './LoaderScene';
import { Piece } from './Piece';
import { PromotionPicker } from './PromotionPicker';
import { showCheckmate, showMove } from './moveScene';
import { neighbour, seatOf, squareAtPoint } from './squares';

const MATE_PAUSE = 300;
const DRAG_THRESHOLD = 5;

type BoardProps = {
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

/** What choosing a square would do, and where the piece would really end up. */
type Target = { kind: 'move' | 'capture' | 'castle'; to: Square };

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

type Drag = { from: Square; x: number; y: number; moving: boolean; wasSelected: boolean };

export function Board({ position, facing, playable, hurried = false, label = 'Chessboard', onTurn, onCheckmateShown }: BoardProps) {
  const { chess, moves, pieces, justTaken } = position;
  const [picked, setSelected] = useState<Square | null>(null);
  const [cursor, setCursor] = useState<Square>('e2');
  const [promoting, setPromoting] = useState<{ from: Square; to: Square } | null>(null);

  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const droppedByHand = useRef(false);
  const shownMoves = useRef(moves.length);
  const [scene] = useState(createScene);

  const lastMove = moves.at(-1);
  const side = chess.turn();
  const checked = chess.isCheck() ? pieces.find((piece) => piece.type === 'k' && piece.color === side)?.square : null;
  const mated = chess.isCheckmate();
  const matedBy = mated && checked ? chess.attackers(checked, side === 'w' ? 'b' : 'w') : [];
  const movable = (square: Square) => playable && chess.get(square)?.color === side;
  // The position can change underneath a choice, for example when stepping through a review.
  const selected = picked && movable(picked) ? picked : null;
  const targets = selected ? targetsFrom(position, selected) : new Map<Square, Target>();

  const checkmateShown = useRef(onCheckmateShown);
  useEffect(() => {
    checkmateShown.current = onCheckmateShown;
  });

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

  function goTo(from: Square, chosen: Square, byHand = false) {
    const to = targets.get(chosen)?.to ?? chosen;
    setSelected(null);
    const needsChoice = chess.moves({ square: from, verbose: true }).some((move) => move.to === to && move.promotion);
    if (needsChoice) {
      setPromoting({ from, to });
      return;
    }
    droppedByHand.current = byHand;
    onTurn?.({ from, to });
  }

  function pick(square: Square) {
    if (!playable) return;
    if (selected && targets.has(square)) goTo(selected, square);
    else setSelected(movable(square) && square !== selected ? square : null);
  }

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
    setSelected(square);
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
      if (held.wasSelected) setSelected(null);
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

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') setSelected(null);
    const next = neighbour(cursor, event.key, facing);
    if (!next) return;
    event.preventDefault();
    board.current?.querySelector<HTMLElement>(`[data-cell="${next}"]`)?.focus();
  }

  function describe(square: Square) {
    const piece = chess.get(square);
    const contents = piece ? `${SIDE_NAMES[piece.color]} ${PIECE_NAMES[piece.type]}` : 'empty';
    const target = targets.get(square);
    const offer = target ? (target.kind === 'castle' ? ', can castle' : ', can move here') : '';
    return `${square}, ${contents}${offer}`;
  }

  return (
    <div className="board-frame" data-facing={facing} data-mated={mated || undefined}>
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
          <div role="grid" aria-label={label} className="cells" onKeyDown={handleKey}>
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
                    onFocus={() => setCursor(square)}
                    // Pointers are handled by the board. A click with no pointer behind it came from a keyboard or a screen reader.
                    onClick={(event) => event.detail === 0 && pick(square)}
                  />
                ))}
              </div>
            ))}
          </div>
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
          side={side}
          facing={facing}
          onCancel={() => setPromoting(null)}
          onChoose={(promotion: PieceSymbol) => {
            setPromoting(null);
            onTurn?.({ ...promoting, promotion });
          }}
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
