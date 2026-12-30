import type { Group, Mesh } from 'three';
import type { TrackedPiece } from '@/features/game/pieces';
import type { Kit } from './kit';
import { type Stage, spotOf } from './stage';

type SolidPieceProps = { piece: TrackedPiece; kit: Kit; cast: Stage['cast']; taken?: boolean };

/** Stands on its square. The choreography finds it through the cast and moves it from there. */
export function SolidPiece({ piece, kit, cast, taken = false }: SolidPieceProps) {
  const { x, z } = spotOf(piece.square);
  return (
    <group
      position={[x, 0, z]}
      visible={!taken}
      ref={(seat: Group | null) => {
        const body = seat?.children[0] as Group | undefined;
        const mesh = body?.children[0] as Mesh | undefined;
        if (!seat || !body || !mesh) return;
        cast.set(piece.id, { seat, body, mesh });
        return () => {
          if (cast.get(piece.id)?.seat === seat) cast.delete(piece.id);
        };
      }}
    >
      <group>
        <mesh geometry={kit.shapes[piece.type]} material={kit.materialFor(piece.color, piece.type)} castShadow receiveShadow />
      </group>
    </group>
  );
}
