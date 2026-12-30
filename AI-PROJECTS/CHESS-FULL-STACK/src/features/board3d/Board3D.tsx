'use client';

import type { Square } from 'chess.js';
import { Canvas } from '@react-three/fiber';
import { type PointerEvent, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { usePageMode, usePageTheme } from '@/features/settings/pageLook';
import { useSettings } from '@/features/settings/settings';
import { Button } from '@/ui/Button';
import type { BoardProps } from '../board/Board';
import { Cells } from '../board/Cells';
import { PromotionPicker } from '../board/PromotionPicker';
import { useMoveChoice } from '../board/useMoveChoice';
import { type Handles, Table } from './Table';
import { CARRIED } from './choreography';
import { FIELD_OF_VIEW } from './framing';
import { type Kit, loadKit } from './kit';
import { type Palette, readPalette } from './palette';
import { type Hit, hitsAlong, onLevel, squareBeneath } from './pointing';
import { spotOf } from './stage';

const STILL = 6;
const DOUBLE_TAP = 320;

type Press = { x: number; y: number; hit: Hit | null; wasSelected: boolean; carrying: boolean; moved: boolean };

type Board3DProps = BoardProps & {
  /** The player has asked for the flat board. Rise above this one, then hand over. */
  leaving: boolean;
  onReady: () => void;
  onLeft: () => void;
  onGiveUp: (why: 'slow' | 'lost') => void;
};

export function Board3D({
  position,
  facing,
  playable,
  hurried = false,
  label = 'Chessboard',
  onTurn,
  onCheckmateShown,
  leaving,
  onReady,
  onLeft,
  onGiveUp,
}: Board3DProps) {
  const droppedByHand = useRef(false);
  const choice = useMoveChoice({
    position,
    playable,
    onTurn: (turn, byHand) => {
      droppedByHand.current = byHand;
      onTurn?.(turn);
    },
  });
  const { selected, targets, movable } = choice;
  const { coordinates, highContrast } = useSettings();
  const mode = usePageMode();
  const frame = useRef<HTMLDivElement>(null);
  const handles = useRef<Handles | null>(null);
  const press = useRef<Press | null>(null);
  const lastTap = useRef(0);
  const [focused, setFocused] = useState<Square | null>(null);
  const [moved, setMoved] = useState(false);
  const [sharp, setSharp] = useState(true);
  const dress = useDress(frame);

  /** The nearest thing under the pointer that a press would do something with, or else just the nearest. */
  function under(event: PointerEvent): Hit | null {
    const here = handles.current;
    const box = frame.current?.getBoundingClientRect();
    if (!here || !box) return null;
    const hits = hitsAlong(here.rig.sightFrom(event.clientX, event.clientY, box), position.pieces, here.stage.cast);
    return hits.find(({ square }) => targets.has(square) || movable(square)) ?? hits[0] ?? null;
  }

  // Heard before the camera controls hear it, so a press on a piece can keep the camera still.
  function pressDown(event: PointerEvent<HTMLDivElement>) {
    const here = handles.current;
    if (!here || !event.isPrimary || event.button !== 0 || !(event.target instanceof HTMLCanvasElement)) return;
    const hit = under(event);
    const carrying = Boolean(hit && movable(hit.square) && !targets.has(hit.square));
    here.rig.allowOrbit(!carrying);
    press.current = {
      x: event.clientX,
      y: event.clientY,
      hit,
      wasSelected: hit?.square === selected,
      carrying,
      moved: false,
    };
    if (!carrying || !hit) return;
    here.stage.timeline.finish();
    event.currentTarget.setPointerCapture(event.pointerId);
    choice.select(hit.square);
  }

  function heldActor() {
    const square = press.current?.carrying && press.current.hit?.square;
    const piece = square && position.pieces.find((candidate) => candidate.square === square);
    return piece ? handles.current?.stage.cast.get(piece.id) : undefined;
  }

  function pressMove(event: PointerEvent<HTMLDivElement>) {
    const held = press.current;
    const here = handles.current;
    if (!here || !event.isPrimary) return;
    if (!held) {
      if (event.pointerType !== 'mouse') return;
      const square = under(event)?.square;
      const useful = square && (targets.has(square) ? 'pointer' : movable(square) ? 'grab' : '');
      event.currentTarget.style.cursor = useful || '';
      return;
    }
    if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > STILL) held.moved = true;
    const actor = heldActor();
    const box = frame.current?.getBoundingClientRect();
    if (!held.moved || !held.hit || !actor || !box) return;
    // The point first touched stays under the pointer.
    const now = onLevel(here.rig.sightFrom(event.clientX, event.clientY, box), held.hit.at.y);
    if (!now) return;
    const start = spotOf(held.hit.square);
    actor.seat.position.set(start.x + now.x - held.hit.at.x, 0, start.z + now.z - held.hit.at.z);
    actor.body.position.y = CARRIED;
    here.stage.timeline.nudge();
  }

  function pressUp(event: PointerEvent<HTMLDivElement>) {
    const held = press.current;
    const here = handles.current;
    if (!held || !here || !event.isPrimary) return;
    const actor = heldActor();
    press.current = null;
    here.rig.allowOrbit(true);

    if (held.carrying && held.hit) {
      const from = held.hit.square;
      if (!held.moved || !actor) {
        if (held.wasSelected) choice.select(null);
        return;
      }
      const square = event.type === 'pointerup' ? squareBeneath(actor.seat.position) : null;
      if (square && targets.has(square)) {
        actor.body.position.y = 0;
        choice.goTo(from, square, true);
        // Castling and promotion can leave the piece somewhere other than where it was let go.
        const landing = spotOf(targets.get(square)?.to ?? square);
        actor.seat.position.set(landing.x, 0, landing.z);
        return;
      }
      const home = spotOf(from);
      const { x, z } = actor.seat.position;
      here.stage.timeline.play({
        duration: 160,
        easing: 'cubic-bezier(.2, .7, .2, 1)',
        step(progress) {
          actor.seat.position.set(x + (home.x - x) * progress, 0, z + (home.z - z) * progress);
          actor.body.position.y = CARRIED * (1 - progress);
        },
      });
      return;
    }

    if (held.moved || event.type !== 'pointerup') return;
    if (held.hit && targets.has(held.hit.square)) {
      choice.pick(held.hit.square);
      return;
    }
    choice.select(null);
    if (event.timeStamp - lastTap.current < DOUBLE_TAP) here.rig.goHome();
    lastTap.current = event.timeStamp;
  }

  return (
    <div
      ref={frame}
      className="board-solid"
      onPointerDownCapture={pressDown}
      onPointerMove={pressMove}
      onPointerUp={pressUp}
      onPointerCancel={pressUp}
    >
      {dress && (
        <Canvas
          frameloop="demand"
          shadows="percentage"
          dpr={sharp ? [1, 2] : 1}
          camera={{ fov: FIELD_OF_VIEW, near: 1, far: 80 }}
          gl={{ toneMapping: THREE.NeutralToneMapping }}
          aria-hidden="true"
        >
          <Table
            handlesRef={handles}
            position={position}
            choice={choice}
            facing={facing}
            hurried={hurried}
            droppedByHandRef={droppedByHand}
            focused={focused}
            mode={mode}
            look={{ coordinates, highContrast }}
            leaving={leaving}
            onReady={onReady}
            onLeft={onLeft}
            onMoved={setMoved}
            onSlow={() => (sharp ? setSharp(false) : onGiveUp('slow'))}
            onLost={() => onGiveUp('lost')}
            onCheckmateShown={onCheckmateShown}
            {...dress}
          />
        </Canvas>
      )}
      <Cells position={position} choice={choice} facing={facing} label={label} onFocusSquare={setFocused} />
      {moved && (
        <Button className="reset-view" onClick={() => handles.current?.rig.goHome()}>
          Reset view
        </Button>
      )}
      {choice.promoting && (
        <PromotionPicker
          square={choice.promoting.to}
          side={position.chess.turn()}
          facing={facing}
          onCancel={choice.cancelPromotion}
          onChoose={choice.promote}
        />
      )}
    </div>
  );
}

/** Shapes, materials and colours for the look the page is wearing. The old ones stay until the new are ready. */
function useDress(frame: { current: Element | null }) {
  const theme = usePageTheme();
  const mode = usePageMode();
  const [dress, setDress] = useState<{ kit: Kit; palette: Palette } | null>(null);
  const kit = useRef<Kit | null>(null);

  useEffect(() => {
    let wanted = true;
    const worn = kit.current;
    const next = worn?.theme === theme ? Promise.resolve(worn) : loadKit(theme);
    next.then((ready) => {
      if (!wanted || !frame.current) {
        if (ready !== kit.current) ready.dispose();
        return;
      }
      kit.current = ready;
      setDress({ kit: ready, palette: readPalette(frame.current) });
    });
    return () => {
      wanted = false;
    };
  }, [theme, mode, frame]);

  useEffect(() => {
    const worn = dress?.kit;
    return () => worn?.dispose();
  }, [dress?.kit]);

  return dress;
}
