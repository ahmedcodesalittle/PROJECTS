import type { Color, PieceSymbol } from 'chess.js';
import { PieceArt } from '@/ui/PieceArt';
import { THEMES, type Theme } from './look';
import { usePageMode } from './pageLook';

const NAMES: Record<Theme, string> = { wood: 'Wood', paper: 'Paper', stone: 'Stone' };

const SAMPLE: [Color, PieceSymbol][] = [
  ['b', 'r'],
  ['b', 'n'],
  ['w', 'q'],
  ['b', 'k'],
  ['w', 'p'],
  ['b', 'p'],
  ['w', 'b'],
  ['w', 'n'],
];

type ThemeChoiceProps = { value: Theme; onChange: (theme: Theme) => void };

/** Each choice is a real corner of its board, wearing its own theme whatever the page is wearing. */
export function ThemeChoice({ value, onChange }: ThemeChoiceProps) {
  const mode = usePageMode();
  return (
    <fieldset>
      <legend className="mb-2 font-medium">Board and pieces</legend>
      <div className="theme-choice">
        {THEMES.map((theme) => (
          <label key={theme}>
            <input
              type="radio"
              name="theme"
              className="sr-only"
              checked={theme === value}
              onChange={() => onChange(theme)}
            />
            <span className="sample" data-theme={theme} data-mode={mode}>
              <span className="board-surface" />
              {SAMPLE.map(([color, type]) => (
                <PieceArt key={color + type} color={color} type={type} />
              ))}
            </span>
            <span className="theme-name">{NAMES[theme]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
