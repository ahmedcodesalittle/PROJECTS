'use client';

import { useEffect } from 'react';
import { prepareSounds } from '@/lib/sound';
import { dressPage } from './look';
import { useSettings } from './settings';

const DEVICE_WISHES = ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)'];

/** Keeps the page dressed as the settings, and the device, change. */
export function Dresser() {
  useEffect(() => {
    const dress = () => {
      const settings = useSettings.getState();
      dressPage(settings);
      prepareSounds(settings.theme);
      const background = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
    };
    dress();

    const wishes = DEVICE_WISHES.map((query) => window.matchMedia(query));
    wishes.forEach((wish) => wish.addEventListener('change', dress));
    const forget = useSettings.subscribe(dress);
    return () => {
      wishes.forEach((wish) => wish.removeEventListener('change', dress));
      forget();
    };
  }, []);

  return null;
}
