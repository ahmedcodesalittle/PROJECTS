import type { ReactNode } from 'react';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const SoundOnIcon = () => (
  <Icon>
    <path d="M3 8v4h3l4 3.5v-11L6 8z" />
    <path d="M13 7.6c1.2 1.3 1.2 3.5 0 4.8M15.4 5.2c2.6 2.7 2.6 6.9 0 9.6" />
  </Icon>
);

export const SoundOffIcon = () => (
  <Icon>
    <path d="M3 8v4h3l4 3.5v-11L6 8z" />
    <path d="M13.5 8l4 4M17.5 8l-4 4" />
  </Icon>
);

export const TurnIcon = () => (
  <Icon>
    <path d="M4 8.5C5 5.4 8.3 3.6 11.5 4.3c2 .4 3.5 1.7 4.4 3.4M16.4 4.2l-.4 3.7-3.6-.5" />
    <path d="M16 11.5c-1 3.1-4.3 4.9-7.5 4.2-2-.4-3.5-1.7-4.4-3.4M3.6 15.8l.4-3.7 3.6.5" />
  </Icon>
);

export const CubeIcon = () => (
  <Icon>
    <path d="M10 2.8l6.3 3.5v7.4L10 17.2l-6.3-3.5V6.3z" />
    <path d="M3.7 6.3L10 9.9l6.3-3.6M10 9.9v7.3" />
  </Icon>
);

export const BackIcon = () => (
  <Icon>
    <path d="M12.5 4.5L7 10l5.5 5.5" />
  </Icon>
);

export const ForwardIcon = () => (
  <Icon>
    <path d="M7.5 4.5L13 10l-5.5 5.5" />
  </Icon>
);

export const FirstIcon = () => (
  <Icon>
    <path d="M14.5 4.5L9 10l5.5 5.5M5.5 4.5v11" />
  </Icon>
);

export const LastIcon = () => (
  <Icon>
    <path d="M5.5 4.5L11 10l-5.5 5.5M14.5 4.5v11" />
  </Icon>
);

/** One line of play, and the branch that leaves it. */
export const SidelineMark = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M7 2.5v19M7 14.5c0-4.5 9.5-3 9.5-8.5" strokeLinecap="round" />
    <circle cx="16.5" cy="4.5" r="2.2" fill="currentColor" stroke="none" />
  </svg>
);
