'use client';

import { useEffect } from 'react';
import { playSound, prepareSounds, unlockSoundOnFirstTouch, useSoundSettings } from '@/lib/sound';
import { Button } from '@/ui/Button';
import { Tick } from '@/ui/Tick';
import { useSettings, useSettled } from './settings';

export function SoundSettings() {
  const { muted, volume, toggleMute, setVolume } = useSoundSettings();
  const theme = useSettings((settings) => settings.theme);
  const settled = useSettled();

  useEffect(() => unlockSoundOnFirstTouch(), []);

  async function preview() {
    await prepareSounds(theme);
    playSound(`${theme}-move`);
    playSound(`${theme}-check`, { delay: 700 });
  }

  if (!settled) return null;
  return (
    <>
      <h2>Sounds</h2>
      <Tick label="Play sounds" hint="M turns them on and off during a game." checked={!muted} onChange={toggleMute} />
      <label className="flex flex-col gap-1">
        <span className="font-medium">Volume</span>
        <input
          type="range"
          className="slider"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          disabled={muted}
          aria-valuetext={`${Math.round(volume * 100)}%`}
          onChange={(event) => setVolume(Number(event.target.value))}
        />
      </label>
      <div className="flex flex-col items-start gap-2">
        <Button disabled={muted} onClick={preview}>
          Hear a move and a check
        </Button>
        <p className="text-muted">Wood, paper and stone each have their own.</p>
      </div>
    </>
  );
}
