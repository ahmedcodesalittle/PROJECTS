import type { Metadata } from 'next';
import { GameScreen } from '@/features/game/GameScreen';

export const metadata: Metadata = { title: 'Game' };

export default async function PlayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GameScreen id={id} />;
}
