/** The stylesheet stays the one place for colours. The 3D board reads what the page around it is wearing. */
export function readPalette(element: Element) {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(`--${name}`).trim();
  return {
    frame: read('frame'),
    inlay: read('inlay'),
    accent: read('accent'),
    trace: read('trace'),
    mark: read('mark'),
    alarm: read('alarm'),
    felt: read('felt'),
    bracket: read('bracket'),
    plainLight: read('plain-light'),
    plainDark: read('plain-dark'),
    labelOnLight: read('label-on-light'),
    labelOnDark: read('label-on-dark'),
    font: style.fontFamily,
  };
}

export type Palette = ReturnType<typeof readPalette>;
