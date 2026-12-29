import { useEffect, useMemo, useRef } from 'react';
import { type BranchNode, layOut } from './tree';

const STEP = 18;
const DROP = 22;
const EDGE = 14;

type BranchTreeProps = {
  length: number;
  branches: BranchNode[];
  at: string;
  /** Nodes on the way to the current one, drawn darker. */
  path: Set<string>;
  turning: number[];
  onVisit: (id: string) => void;
};

/**
 * The game as a straight line, with what-ifs growing off it.
 * Hidden from screen readers: the step buttons and the list of branches do the same job in words.
 */
export function BranchTree({ length, branches, at, path, turning, onVisit }: BranchTreeProps) {
  const holder = useRef<HTMLDivElement>(null);
  const placed = useMemo(() => layOut(length, branches), [length, branches]);
  const spots = new Map(placed.map((spot) => [spot.id, { ...spot, x: EDGE + spot.column * STEP, y: EDGE + spot.row * DROP }]));

  const width = EDGE * 2 + Math.max(...placed.map(({ column }) => column)) * STEP;
  const height = EDGE * 2 + Math.max(...placed.map(({ row }) => row)) * DROP;
  const here = spots.get(at);

  useEffect(() => {
    const element = holder.current;
    if (!element || !here) return;
    element.scrollTo({ left: here.x - element.clientWidth / 2, top: here.y - element.clientHeight / 2, behavior: 'smooth' });
  }, [here?.x, here?.y]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={holder} className="tree" aria-hidden="true">
      <svg width={width} height={height}>
        {[...spots.values()].map(({ id, parent, x, y, row }) => {
          const from = parent ? spots.get(parent) : null;
          if (!from) return null;
          const curve = from.y === y ? `M${from.x} ${y}H${x}` : `M${from.x} ${from.y}C${from.x} ${y} ${from.x + 4} ${y} ${x} ${y}`;
          return <path key={id} d={curve} data-row={row ? 'branch' : 'trunk'} data-walked={path.has(id) || undefined} />;
        })}
        {[...spots.values()].map(({ id, column, row, x, y }) => {
          const turned = row === 0 && turning.includes(column - 1);
          return (
            <g key={id} className="tree-stop" onClick={() => onVisit(id)} data-here={id === at || undefined}>
              <rect x={x - STEP / 2} y={y - DROP / 2} width={STEP} height={DROP} />
              {turned ? (
                <path className="tree-turn" d={`M${x} ${y - 7}l7 7-7 7-7-7z`} />
              ) : (
                <circle cx={x} cy={y} r={id === at ? 5.5 : 3} />
              )}
              {turned && id === at && <circle className="tree-ring" cx={x} cy={y} r={10} />}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
