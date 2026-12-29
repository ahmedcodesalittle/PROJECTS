import type { Color, PieceSymbol } from 'chess.js';
import { PieceArt } from '@/ui/PieceArt';
import { THEMES, type Mode, type Theme } from './look';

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

type ThemeChoiceProps = { value: Theme; mode: Mode; onChange: (theme: Theme) => void };

/** Each choice is a real corner of its board, wearing its own theme whatever the page is wearing. */
export function ThemeChoice({ value, mode, onChange }: ThemeChoiceProps) {
  return (
    <fieldset>
      <legend className="sr-only">Theme</legend>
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
