import type { Color, PieceSymbol } from 'chess.js';
import * as THREE from 'three';
import { SIDE_NAMES, PIECE_NAMES } from '@/features/game/wording';
import type { Theme } from '@/features/settings/look';
import { makeCard } from './card';
import { makeTurned } from './turned';

const TYPES: PieceSymbol[] = ['p', 'n', 'b', 'r', 'q', 'k'];
const COLORS: Color[] = ['w', 'b'];

/** Everything one theme needs before its board can be drawn. */
export type Kit = {
  theme: Theme;
  shapes: Record<PieceSymbol, THREE.BufferGeometry>;
  materialFor: (color: Color, type: PieceSymbol) => THREE.MeshStandardMaterial;
  board: THREE.Texture;
  dispose: () => void;
};

const shapesMade = new Map<'turned' | 'card', Kit['shapes']>();

/** Shapes are made once and shared by every piece, and by wood and stone. */
function shapesFor(theme: Theme): Kit['shapes'] {
  const kind = theme === 'paper' ? 'card' : 'turned';
  const made = shapesMade.get(kind) ?? {
    p: kind === 'card' ? makeCard('p') : makeTurned('p'),
    n: kind === 'card' ? makeCard('n') : makeTurned('n'),
    b: kind === 'card' ? makeCard('b') : makeTurned('b'),
    r: kind === 'card' ? makeCard('r') : makeTurned('r'),
    q: kind === 'card' ? makeCard('q') : makeTurned('q'),
    k: kind === 'card' ? makeCard('k') : makeTurned('k'),
  };
  shapesMade.set(kind, made);
  return made;
}

const sideName = (color: Color) => SIDE_NAMES[color].toLowerCase();

async function picture(url: string): Promise<THREE.Texture> {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The drawn piece on bare card, so the cut edge of the sheet shows white around either colour. */
async function print(color: Color, type: PieceSymbol): Promise<THREE.Texture> {
  const image = await new THREE.ImageLoader().loadAsync(`/pieces/paper/${sideName(color)}-${PIECE_NAMES[type]}.webp`);
  const sheet = document.createElement('canvas');
  sheet.width = image.width;
  sheet.height = image.height;
  const pen = sheet.getContext('2d');
  if (pen) {
    pen.fillStyle = color === 'w' ? '#dcdad3' : '#e9e7e0';
    pen.fillRect(0, 0, sheet.width, sheet.height);
    pen.drawImage(image, 0, 0);
  }
  const texture = new THREE.CanvasTexture(sheet);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export async function loadKit(theme: Theme): Promise<Kit> {
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const board = picture(`/boards/${theme}.webp`);

  if (theme === 'paper') {
    await Promise.all(
      COLORS.flatMap((color) =>
        TYPES.map(async (type) => {
          const map = await print(color, type);
          materials.set(color + type, new THREE.MeshStandardMaterial({ map, roughness: 0.95, envMapIntensity: 0.7 }));
        }),
      ),
    );
  } else {
    const finish = theme === 'wood' ? { roughness: 0.42, envMapIntensity: 0.75 } : { roughness: 0.2, envMapIntensity: 1 };
    await Promise.all(
      COLORS.map(async (color) => {
        const map = await picture(`/textures/${theme}-${sideName(color)}.webp`);
        map.wrapS = THREE.MirroredRepeatWrapping;
        map.wrapT = THREE.MirroredRepeatWrapping;
        const material = new THREE.MeshStandardMaterial({ map, color: color === 'w' ? '#ece6dc' : '#ffffff', ...finish });
        TYPES.forEach((type) => materials.set(color + type, material));
      }),
    );
  }

  const boardTexture = await board;
  const plain = new THREE.MeshStandardMaterial();
  return {
    theme,
    shapes: shapesFor(theme),
    materialFor: (color, type) => materials.get(color + type) ?? plain,
    board: boardTexture,
    dispose() {
      boardTexture.dispose();
      materials.forEach((material) => {
        material.map?.dispose();
        material.dispose();
      });
    },
  };
}
