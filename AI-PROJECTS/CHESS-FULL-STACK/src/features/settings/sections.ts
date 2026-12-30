import { ACCOUNTS_ON } from '@/features/account/configured';

export const SECTIONS = [
  { href: '/settings/profile', label: 'Profile' },
  { href: '/settings/appearance', label: 'Appearance' },
  { href: '/settings/sounds', label: 'Sounds' },
  { href: '/settings/accessibility', label: 'Accessibility' },
  ...(ACCOUNTS_ON ? [{ href: '/settings/account', label: 'Account' }] : []),
];
