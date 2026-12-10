import { DEFAULT_UI_FONT_SIZE, clampUiFontSize } from '@shared/ipc/schemas';

/**
 * Applies the global UI font size and proportional scale CSS custom properties
 * on the document root so every panel updates immediately.
 */
export function applyUiFontSize(fontSize: number): number {
  const clamped = clampUiFontSize(fontSize);
  const scale = clamped / DEFAULT_UI_FONT_SIZE;
  const root = document.documentElement;
  root.style.setProperty('--ui-font-size', `${clamped}px`);
  root.style.setProperty('--ui-font-scale', String(scale));
  root.setAttribute('data-font-size', String(clamped));
  return clamped;
}
