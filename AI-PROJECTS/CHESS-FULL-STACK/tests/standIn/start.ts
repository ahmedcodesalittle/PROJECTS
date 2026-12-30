import type { FullConfig } from '@playwright/test';
import { startStandIn } from './server';

export default async function start({ metadata }: FullConfig) {
  const standIn = await startStandIn(metadata.standInPort);
  return () => standIn.close();
}
