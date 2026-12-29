import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEMES } from './look';

const css = readFileSync('src/app/themes.css', 'utf8');

function colours(theme: string, mode: string): Record<string, string> {
  const block = css.split(`[data-theme='${theme}'][data-mode='${mode}'] {`)[1].split('}')[0];
  return Object.fromEntries([...block.matchAll(/--([\w-]+): (#\w{6});/g)].map(([, name, value]) => [name, value]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const LOOKS = THEMES.flatMap((theme) => ['light', 'dark'].map((mode) => [theme, mode] as const));

/** WCAG AA asks 4.5 for text and 3 for the edges of controls. */
describe.each(LOOKS)('%s, %s', (theme, mode) => {
  const look = colours(theme, mode);

  it.each([
    ['text', 'bg'],
    ['text', 'surface'],
    ['muted', 'bg'],
    ['muted', 'surface'],
    ['on-accent', 'accent'],
    ['inlay', 'frame'],
  ])('%s is readable on %s', (ink, paper) => {
    expect(contrast(look[ink], look[paper])).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps warnings readable, and the accent and alarm visible', () => {
    expect(contrast('#ffffff', look.alarm)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(look.accent, look.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(look.alarm, look.bg)).toBeGreaterThanOrEqual(3);
  });
});
