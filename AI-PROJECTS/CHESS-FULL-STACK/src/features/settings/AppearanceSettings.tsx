'use client';

import { Choices } from '@/ui/Choices';
import type { Look } from './look';
import { useSettings, useSettled } from './settings';

const MODES: { label: string; value: Look['mode'] }[] = [
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
  { label: 'Match my device', value: 'device' },
];

export function AppearanceSettings() {
  const { mode, change } = useSettings();
  if (!useSettled()) return null;
  return (
    <>
      <h2>Appearance</h2>
      <Choices legend="Light or dark" options={MODES} value={mode} onChange={(picked) => change({ mode: picked })} />
      <p className="text-muted">Dark is the same board by lamplight. It works with all three themes.</p>
    </>
  );
}
