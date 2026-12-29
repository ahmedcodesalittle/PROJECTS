import type { Metadata } from 'next';
import { GamesScreen } from '@/features/history/GamesScreen';

export const metadata: Metadata = { title: 'Games' };

export default function GamesPage() {
  return <GamesScreen />;
}
