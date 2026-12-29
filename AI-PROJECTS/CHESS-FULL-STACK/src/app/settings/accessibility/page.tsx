import type { Metadata } from 'next';
import { AccessibilitySettings } from '@/features/settings/AccessibilitySettings';

export const metadata: Metadata = { title: 'Accessibility' };

export default function AccessibilityPage() {
  return <AccessibilitySettings />;
}
