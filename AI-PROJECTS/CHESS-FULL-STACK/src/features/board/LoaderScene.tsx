/** Four square rings, innermost first, that hold back the light until the pawn lands. */
const RINGS = [3, 2, 1, 0].map((inset) => {
  const size = 8 - inset * 2;
  const outer = `M${inset} ${inset}h${size}v${size}h${-size}z`;
  const hole = size > 2 ? `M${inset + 1} ${inset + 1}v${size - 2}h${size - 2}v${-(size - 2)}z` : '';
  return outer + hole;
});

/**
 * Part of the first HTML and animated by CSS alone, so it plays before any script arrives.
 * It is only visible while the page carries `data-scene="loading"`. See arrival.ts for how it ends.
 */
export function LoaderScene() {
  return (
    <div className="loader" aria-hidden="true">
      <div className="loader-floor">
        <div className="board-surface" />
        <svg viewBox="0 0 8 8" className="loader-rings">
          {RINGS.map((ring) => (
            <path key={ring} d={ring} />
          ))}
        </svg>
        <div className="loader-edge" />
      </div>
      <div className="loader-pawn">
        <svg viewBox="0 0 100 100">
          <defs>
            <linearGradient id="loader-pawn" x1="0" x2="1">
              <stop offset="0" stopColor="var(--pawn-1)" />
              <stop offset=".55" stopColor="var(--pawn-2)" />
              <stop offset="1" stopColor="var(--pawn-3)" />
            </linearGradient>
          </defs>
          <ellipse className="loader-pawn-shadow" cx="52" cy="90" rx="34" ry="6" />
          <g className="loader-pawn-body" fill="url(#loader-pawn)" stroke="var(--pawn-ink)" strokeWidth="1.3">
            <path d="M25 86 C25 70 34 62 43 56 L57 56 C66 62 75 70 75 86 Z" />
            <ellipse cx="50" cy="51" rx="18" ry="10.5" />
            <circle cx="50" cy="31" r="13" />
            <rect x="19" y="82" width="62" height="10" rx="3.5" />
          </g>
        </svg>
      </div>
    </div>
  );
}
