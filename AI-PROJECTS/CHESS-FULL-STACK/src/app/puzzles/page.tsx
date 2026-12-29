import type { Metadata } from 'next';
import { PuzzleScreen } from '@/features/puzzles/PuzzleScreen';

export const metadata: Metadata = { title: 'Puzzles' };

export default function PuzzlesPage() {
  return <PuzzleScreen />;
}
