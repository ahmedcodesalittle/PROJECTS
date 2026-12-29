'use client';

import { Tick } from '@/ui/Tick';
import { ThemeChoice } from './ThemeChoice';
import { useSettings, useSettled } from './settings';
import { usePageMode } from './usePageMode';

export function AccessibilitySettings() {
  const { theme, stillness, highContrast, largeMoves, readAloud, change } = useSettings();
  const mode = usePageMode();
  if (!useSettled()) return null;
  return (
    <>
      <h2>Accessibility</h2>
      <div className="flex flex-col gap-3">
        <Tick
          label="Reduce motion"
          hint="Pieces fade instead of moving. This is always on if your device asks for it."
          checked={stillness === 'always'}
          onChange={(on) => change({ stillness: on ? 'always' : 'device' })}
        />
        <Tick
          label="High-contrast board"
          hint="Flat, plain squares that every piece stands out from."
          checked={highContrast}
          onChange={(on) => change({ highContrast: on })}
        />
        <Tick label="Larger move list" checked={largeMoves} onChange={(on) => change({ largeMoves: on })} />
        <Tick
          label="Read moves aloud"
          hint="Uses your device's own voice. Screen readers hear every move without this."
          checked={readAloud}
          onChange={(on) => change({ readAloud: on })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <p className="font-medium">Theme</p>
        <ThemeChoice value={theme} mode={mode} onChange={(picked) => change({ theme: picked })} />
      </div>
    </>
  );
}
