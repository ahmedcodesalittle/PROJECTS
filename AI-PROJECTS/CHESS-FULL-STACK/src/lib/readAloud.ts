import { useSoundSettings } from './sound';

/** Speaks with the device's own voice. A new move cuts off the last one, so it never falls behind. */
export function readAloud(text: string) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en';
  utterance.volume = useSoundSettings.getState().volume;
  window.speechSynthesis.speak(utterance);
}
