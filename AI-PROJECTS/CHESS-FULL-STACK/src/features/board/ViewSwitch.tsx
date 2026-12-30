'use client';

import { useSettings } from '@/features/settings/settings';
import { Button } from '@/ui/Button';
import { CubeIcon } from '@/ui/icons';

/** Named after what it does rather than what is showing now. */
export function ViewSwitch() {
  const { view, change } = useSettings();
  const other = view === '3d' ? '2d' : '3d';
  const name = other.toUpperCase();
  return (
    <Button look="plain" aria-label={`Switch to the ${name} board`} onClick={() => change({ view: other })}>
      <CubeIcon />
      {name}
    </Button>
  );
}
