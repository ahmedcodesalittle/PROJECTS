import type { Metadata } from 'next';
import { SoundSettings } from '@/features/settings/SoundSettings';

export const metadata: Metadata = { title: 'Sounds' };

export default function SoundsPage() {
  return <SoundSettings />;
}
