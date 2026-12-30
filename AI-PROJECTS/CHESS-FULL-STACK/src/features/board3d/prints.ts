import type { Color } from 'chess.js';
import * as THREE from 'three';
import type { Coordinates } from '@/features/settings/look';
import type { Palette } from './palette';

function draw(size: number, paint: (pen: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const sheet = document.createElement('canvas');
  sheet.width = size;
  sheet.height = size;
  const pen = sheet.getContext('2d');
  if (pen) paint(pen);
  const texture = new THREE.CanvasTexture(sheet);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export type MarkKind = 'last' | 'selected' | 'checked' | 'move' | 'capture' | 'castle' | 'focus';

/** The same shapes as the marks on the flat board, so nothing has to be learnt twice. */
export function drawMark(kind: MarkKind, palette: Palette): THREE.CanvasTexture {
  const size = 128;
  return draw(size, (pen) => {
    const ring = (radius: number, width: number, colour: string) => {
      pen.lineWidth = width;
      pen.strokeStyle = colour;
      pen.beginPath();
      pen.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
      pen.stroke();
    };
    const frame = (width: number, colour: string, inset = 0) => {
      pen.lineWidth = width;
      pen.strokeStyle = colour;
      pen.strokeRect(inset + width / 2, inset + width / 2, size - width - inset * 2, size - width - inset * 2);
    };

    if (kind === 'last' || kind === 'selected') {
      pen.globalAlpha = kind === 'last' ? 0.5 : 0.42;
      pen.fillStyle = kind === 'last' ? palette.trace : palette.mark;
      pen.fillRect(0, 0, size, size);
      pen.globalAlpha = 1;
      if (kind === 'selected') frame(6, palette.mark);
    } else if (kind === 'checked') {
      pen.fillStyle = palette.alarm;
      pen.globalAlpha = 0.5;
      pen.fillRect(0, 0, size, size);
      pen.globalAlpha = 1;
      pen.strokeStyle = palette.alarm;
      pen.lineWidth = 7;
      for (let start = -size; start < size; start += 16) {
        pen.beginPath();
        pen.moveTo(start, 0);
        pen.lineTo(start + size, size);
        pen.stroke();
      }
    } else if (kind === 'move') {
      pen.fillStyle = palette.felt;
      pen.beginPath();
      pen.arc(size / 2, size / 2, 19, 0, Math.PI * 2);
      pen.fill();
      ring(20, 4, palette.mark);
    } else if (kind === 'castle') {
      ring(54, 13, palette.mark);
      ring(54, 7, palette.felt);
    } else if (kind === 'capture') {
      pen.strokeStyle = palette.bracket;
      pen.lineWidth = 8;
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const corner = (at: number) => (at ? size - 9 : 9);
        const inward = (at: number) => (at ? -34 : 34);
        pen.beginPath();
        pen.moveTo(corner(x) + inward(x), corner(y));
        pen.lineTo(corner(x), corner(y));
        pen.lineTo(corner(x), corner(y) + inward(y));
        pen.stroke();
      }
    } else {
      frame(6, '#ffffff');
      frame(5, palette.accent, 6);
    }
  });
}

type Lettering = { palette: Palette; facing: Color; coordinates: Coordinates; width: number };

/** The inlaid line and the coordinates, printed on one clear sheet the size of the whole board. */
export function drawLettering({ palette, facing, coordinates, width }: Lettering): THREE.CanvasTexture {
  const size = 2048;
  const unit = size / width;
  const rim = (width - 8) / 2;
  return draw(size, (pen) => {
    pen.strokeStyle = palette.inlay;
    pen.globalAlpha = 0.8;
    pen.lineWidth = 3;
    const inset = (rim - 0.045) * unit;
    pen.strokeRect(inset, inset, size - inset * 2, size - inset * 2);
    pen.globalAlpha = 1;
    if (coordinates === 'off') return;

    const outside = coordinates === 'outside';
    pen.textBaseline = 'middle';
    pen.textAlign = 'center';
    pen.font = `500 ${Math.round(unit * (outside ? 0.2 : 0.19))}px ${palette.font}`;
    if (facing === 'b') {
      pen.translate(size, size);
      pen.rotate(Math.PI);
    }
    const files = facing === 'w' ? 'abcdefgh' : 'hgfedcba';
    const ranks = facing === 'w' ? '87654321' : '12345678';
    const inked = (dark: boolean) => (outside ? palette.inlay : dark ? palette.labelOnDark : palette.labelOnLight);
    for (let step = 0; step < 8; step++) {
      const along = (rim + step + 0.5) * unit;
      pen.fillStyle = inked(step % 2 === 0);
      if (outside) pen.fillText(files[step], along, size - (rim / 2 - 0.01) * unit);
      else pen.fillText(files[step], along + 0.38 * unit, size - (rim + 0.12) * unit);
      pen.fillStyle = inked(step % 2 === 1);
      if (outside) pen.fillText(ranks[step], (rim / 2 - 0.01) * unit, along);
      else pen.fillText(ranks[step], (rim + 0.1) * unit, along - 0.36 * unit);
    }
  });
}

/** Flat, plain squares for the high-contrast setting. */
export function drawPlainSquares(palette: Palette): THREE.CanvasTexture {
  return draw(512, (pen) => {
    for (let square = 0; square < 64; square++) {
      const column = square % 8;
      const row = Math.floor(square / 8);
      pen.fillStyle = (column + row) % 2 ? palette.plainDark : palette.plainLight;
      pen.fillRect(column * 64, row * 64, 64, 64);
    }
  });
}
