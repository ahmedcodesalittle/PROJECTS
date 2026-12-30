import type { Color, Square } from 'chess.js';
import { type RefObject, useEffect, useMemo } from 'react';
import type * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Coordinates } from '@/features/settings/look';
import type { Kit } from './kit';
import type { Palette } from './palette';
import { type MarkKind, drawLettering, drawMark, drawPlainSquares } from './prints';
import { spotOf } from './stage';

const LEVEL: [number, number, number] = [-Math.PI / 2, 0, 0];

/** A sheet of card, a wooden box, a slab. */
const SLAB = {
  paper: { depth: 0.07, corner: 0.01, roughness: 0.95 },
  wood: { depth: 0.42, corner: 0.07, roughness: 0.45 },
  stone: { depth: 0.5, corner: 0.035, roughness: 0.28 },
};

/** Frees a texture when it is replaced. React Three Fiber only does this for things it made itself. */
function useMade<Made extends { dispose: () => void }>(make: () => Made, needs: unknown[]): Made {
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const made = useMemo(make, needs);
  useEffect(() => () => made.dispose(), [made]);
  return made;
}

type SolidBoardProps = {
  kit: Kit;
  palette: Palette;
  facing: Color;
  coordinates: Coordinates;
  highContrast: boolean;
  width: number;
  surface: RefObject<THREE.MeshStandardMaterial | null>;
};

export function SolidBoard({ kit, palette, facing, coordinates, highContrast, width, surface }: SolidBoardProps) {
  const { depth, corner, roughness } = SLAB[kit.theme];
  const slab = useMade(() => new RoundedBoxGeometry(width, depth, width, 3, corner), [width, depth, corner]);
  const plain = useMade(() => drawPlainSquares(palette), [palette]);
  const lettering = useMade(
    () => drawLettering({ palette, facing, coordinates, width }),
    [palette, facing, coordinates, width],
  );
  return (
    <group>
      <mesh geometry={slab} position-y={-depth / 2 - 0.002} castShadow receiveShadow>
        <meshStandardMaterial color={palette.frame} roughness={roughness} envMapIntensity={0.8} />
      </mesh>
      <mesh rotation={LEVEL} receiveShadow>
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial
          ref={surface}
          key={highContrast ? 'plain' : 'drawn'}
          map={highContrast ? plain : kit.board}
          roughness={highContrast ? 0.95 : roughness + 0.3}
          envMapIntensity={kit.theme === 'stone' ? 0.8 : 0.5}
        />
      </mesh>
      <mesh rotation={LEVEL} position-y={0.004}>
        <planeGeometry args={[width, width]} />
        <meshBasicMaterial map={lettering} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation={LEVEL} position-y={-depth - 0.004} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <shadowMaterial transparent opacity={0.3} />
      </mesh>
    </group>
  );
}

const KINDS: MarkKind[] = ['last', 'selected', 'checked', 'move', 'capture', 'castle', 'focus'];

export function Marks({ marks, palette }: { marks: { kind: MarkKind; square: Square }[]; palette: Palette }) {
  const drawn = useMade(() => {
    const textures = new Map(KINDS.map((kind) => [kind, drawMark(kind, palette)]));
    return { of: (kind: MarkKind) => textures.get(kind), dispose: () => textures.forEach((texture) => texture.dispose()) };
  }, [palette]);
  return marks.map(({ kind, square }) => {
    const { x, z } = spotOf(square);
    return (
      <mesh key={kind + square} rotation={LEVEL} position={[x, 0.006 + KINDS.indexOf(kind) * 0.001, z]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={drawn.of(kind)} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    );
  });
}
