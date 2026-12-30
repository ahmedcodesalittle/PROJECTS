import type { Color, Square } from 'chess.js';
import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import type { Position } from '@/features/game/game';
import type { Look, Mode } from '@/features/settings/look';
import { MATE_PAUSE } from '../board/Board';
import type { MoveChoice } from '../board/useMoveChoice';
import { Light } from './Light';
import { Marks, SolidBoard } from './SolidBoard';
import { SolidPiece } from './SolidPiece';
import { showCheckmate, showMove } from './choreography';
import type { Kit } from './kit';
import type { Palette } from './palette';
import type { MarkKind } from './prints';
import { Rig } from './rig';
import type { Stage } from './stage';
import { Timeline } from './timeline';

/** What the pointer needs to reach from outside the canvas. */
export type Handles = { rig: Rig; stage: Stage };

type TableProps = {
  handlesRef: RefObject<Handles | null>;
  position: Position;
  choice: MoveChoice;
  facing: Color;
  hurried: boolean;
  droppedByHandRef: RefObject<boolean>;
  focused: Square | null;
  kit: Kit;
  palette: Palette;
  mode: Mode;
  look: Pick<Look, 'coordinates' | 'highContrast'>;
  leaving: boolean;
  onReady: () => void;
  onLeft: () => void;
  onMoved: (moved: boolean) => void;
  onSlow: () => void;
  onLost: () => void;
  onCheckmateShown?: () => void;
};

/** Below this the letters outside the frame would be too small to read, as on the flat board. */
const COMPACT = 560;

export function Table(props: TableProps) {
  const { handlesRef, position, choice, facing, kit, palette, mode, look, focused, leaving } = props;
  const get = useThree((state) => state.get);
  const size = useThree((state) => state.size);
  const [camera] = useState(() => new Timeline(() => get().invalidate()));
  const [timeline] = useState(() => new Timeline(() => get().invalidate()));
  const rig = useRef<Rig | null>(null);
  const surface = useRef<THREE.MeshStandardMaterial | null>(null);
  const [cast] = useState<Stage['cast']>(() => new Map());
  const stage = useMemo<Stage>(() => ({ timeline, cast, kit, surface }), [timeline, cast, kit]);

  const compact = size.width < COMPACT;
  const coordinates = compact && look.coordinates === 'outside' ? 'inside' : look.coordinates;
  const width = coordinates === 'outside' ? 8.9 : 8.4;

  const told = useRef(props);
  useEffect(() => {
    told.current = props;
  });

  useLayoutEffect(() => {
    const state = get();
    const canvas = state.gl.domElement;
    const made = new Rig(state.camera as THREE.PerspectiveCamera, canvas, camera, state.invalidate, (moved) =>
      told.current.onMoved(moved),
    );
    rig.current = made;
    const lost = () => told.current.onLost();
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      made.dispose();
      rig.current = null;
    };
  }, [get, camera]);

  useLayoutEffect(() => {
    rig.current?.setFrame(size.width / size.height, width / 2);
  }, [size, width]);

  const seated = useRef<Color | null>(null);
  useLayoutEffect(() => {
    // It opens looking straight down, just as the flat board does, and then settles into its seat.
    if (seated.current === null) rig.current?.startOverhead(facing);
    else if (seated.current !== facing) rig.current?.goHome(facing);
    seated.current = facing;
  }, [facing]);

  useEffect(() => {
    if (leaving) rig.current?.goOverhead(() => told.current.onLeft());
    else rig.current?.goHome();
  }, [leaving]);

  useLayoutEffect(() => {
    handlesRef.current = rig.current && { rig: rig.current, stage };
    return () => {
      handlesRef.current = null;
    };
  }, [handlesRef, stage]);

  useEffect(() => get().invalidate());

  const drawn = useRef(0);
  const pace = usePace(() => told.current.onSlow());
  useFrame(() => {
    const now = performance.now();
    pace(now, camera.busy || timeline.busy);
    camera.tick(now);
    timeline.tick(now);
    drawn.current += 1;
    if (drawn.current === 1) get().invalidate();
    if (drawn.current === 2) told.current.onReady();
  });

  const lastMove = position.moves.at(-1);
  const marks: { kind: MarkKind; square: Square }[] = [
    ...(lastMove ? [lastMove.from, lastMove.to].map((square) => ({ kind: 'last' as const, square })) : []),
    ...(choice.checked ? [{ kind: 'checked' as const, square: choice.checked }] : []),
    ...(choice.selected ? [{ kind: 'selected' as const, square: choice.selected }] : []),
    ...[...choice.targets].map(([square, { kind }]) => ({ kind, square })),
    ...(focused ? [{ kind: 'focus' as const, square: focused }] : []),
  ];

  return (
    <>
      <Light mode={mode} turned={facing === 'b'} />
      <SolidBoard kit={kit} palette={palette} facing={facing} width={width} surface={surface} {...look} coordinates={coordinates} />
      <Marks marks={marks} palette={palette} />
      <Pieces key={kit.theme} {...props} stage={stage} />
    </>
  );
}

type PiecesProps = TableProps & { stage: Stage };

/** Remade when the theme changes, so that nothing half broken in one material is left standing in another. */
function Pieces({ stage, position, choice, facing, hurried, droppedByHandRef, onCheckmateShown }: PiecesProps) {
  const { moves, pieces, justTaken } = position;
  const { kit, cast, timeline } = stage;
  const shownMoves = useRef(moves.length);
  const checkmateShown = useRef(onCheckmateShown);
  useEffect(() => {
    checkmateShown.current = onCheckmateShown;
  });

  useLayoutEffect(() => {
    const isNewMove = moves.length === shownMoves.current + 1;
    shownMoves.current = moves.length;
    const move = moves.at(-1);
    let landing = 0;
    if (isNewMove && move) {
      landing = showMove({ stage, position, move, facing, dropped: droppedByHandRef.current, hurried });
    }
    droppedByHandRef.current = false;

    const timers: number[] = [];
    if (position.chess.isCheckmate()) {
      const delay = isNewMove ? landing + MATE_PAUSE : 0;
      const { settled, sound, soundAt } = showCheckmate(stage, position, choice.matedBy, facing, delay);
      if (isNewMove) timers.push(window.setTimeout(sound, soundAt));
      else timeline.finish();
      timers.push(window.setTimeout(() => checkmateShown.current?.(), isNewMove ? settled : 0));
    }
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timeline.finish();
      timeline.release();
    };
    // Only a new position should replay anything. Turning the board or a ticking clock must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position]);

  return (
    <group dispose={null}>
      {justTaken && <SolidPiece key={`taken-${justTaken.id}`} piece={justTaken} kit={kit} cast={cast} taken />}
      {pieces.map((piece) => (
        <SolidPiece key={piece.id} piece={piece} kit={kit} cast={cast} />
      ))}
    </group>
  );
}

const FRAMES = 40;
const SLOWEST = 1000 / 30;

/** Watches how long frames take while something is moving. Gaps while the board is still say nothing. */
function usePace(onSlow: () => void) {
  const pace = useRef({ last: 0, warmingUp: 6, moving: false, gaps: [] as number[] });
  return (now: number, moving: boolean) => {
    const seen = pace.current;
    const gap = now - seen.last;
    if (seen.moving && moving && gap < 1000 && seen.warmingUp-- < 0) seen.gaps.push(gap);
    seen.last = now;
    seen.moving = moving;
    if (seen.gaps.length < FRAMES) return;
    const average = seen.gaps.reduce((sum, each) => sum + each, 0) / FRAMES;
    seen.gaps = [];
    if (average > SLOWEST) onSlow();
  };
}
