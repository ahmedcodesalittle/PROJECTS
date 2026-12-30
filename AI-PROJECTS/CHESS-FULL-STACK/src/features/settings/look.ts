export const THEMES = ['wood', 'paper', 'stone'] as const;
export type Theme = (typeof THEMES)[number];
export type Mode = 'light' | 'dark';
export type View = '2d' | '3d';
export type Coordinates = 'outside' | 'inside' | 'off';

/** The part of the settings that changes how the page is drawn. */
export type Look = {
  theme: Theme;
  mode: Mode | 'device';
  view: View;
  coordinates: Coordinates;
  stillness: 'device' | 'always';
  highContrast: boolean;
  largeMoves: boolean;
};

export const FIRST_LOOK: Look = {
  theme: 'wood',
  mode: 'light',
  view: '2d',
  coordinates: 'outside',
  stillness: 'device',
  highContrast: false,
  largeMoves: false,
};

export const SETTINGS_KEY = 'sideline:settings';

/**
 * Writes the look onto <html>, where the stylesheet reads it. This also runs as text inside the document head,
 * before anything is drawn, so it must not refer to anything outside itself.
 */
export function dressPage(look: Partial<Look>) {
  const page = document.documentElement;
  const wants = (query: string) => window.matchMedia(query).matches;
  const mode = look.mode ?? 'light';

  page.dataset.theme = look.theme ?? 'wood';
  page.dataset.mode = mode === 'device' ? (wants('(prefers-color-scheme: dark)') ? 'dark' : 'light') : mode;
  page.dataset.coordinates = look.coordinates ?? 'outside';
  page.dataset.contrast = look.highContrast ? 'high' : 'normal';
  page.dataset.moves = look.largeMoves ? 'large' : 'normal';
  page.dataset.motion = look.stillness === 'always' || wants('(prefers-reduced-motion: reduce)') ? 'reduced' : 'full';
}

/** The theme a part of the page is wearing. A sample of another board wears its own. */
export function themeAround(element: Element): Theme {
  const theme = element.closest<HTMLElement>('[data-theme]')?.dataset.theme;
  return THEMES.find((known) => known === theme) ?? 'wood';
}
