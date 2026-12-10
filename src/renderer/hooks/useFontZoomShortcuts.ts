import { useEffect, useRef } from 'react';

interface UseFontZoomShortcutsOptions {
  onStep: (delta: number) => void;
  onReset: () => void;
}

/**
 * Subscribes to Ctrl + Mouse Wheel and Ctrl+0 / Ctrl+= / Ctrl+- font size shortcuts.
 */
export function useFontZoomShortcuts({ onStep, onReset }: UseFontZoomShortcutsOptions): void {
  const onStepRef = useRef(onStep);
  const onResetRef = useRef(onReset);
  onStepRef.current = onStep;
  onResetRef.current = onReset;

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey || e.deltaY === 0) return;
      e.preventDefault();
      onStepRef.current(e.deltaY < 0 ? 1 : -1);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.code === 'Digit0' || e.code === 'Numpad0') {
        e.preventDefault();
        onResetRef.current();
      } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        e.preventDefault();
        onStepRef.current(1);
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        onStepRef.current(-1);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}
