import { useRef } from 'react';

interface SplitHandleProps {
  orientation: 'vertical' | 'horizontal';
  label: string;
  onDragDelta: (deltaPx: number) => void;
}

/**
 * Draggable pane divider supporting pointer resizing across vertical and horizontal splits.
 */
export function SplitHandle({ orientation, label, onDragDelta }: SplitHandleProps) {
  const lastPosRef = useRef<number | null>(null);
  const isVertical = orientation === 'vertical';

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    lastPosRef.current = isVertical ? e.clientX : e.clientY;
    const target = e.currentTarget;
    if (typeof target.setPointerCapture === 'function') {
      target.setPointerCapture(e.pointerId);
    }

    const handleMove = (ev: PointerEvent) => {
      if (lastPosRef.current === null) return;
      const current = isVertical ? ev.clientX : ev.clientY;
      const delta = current - lastPosRef.current;
      if (delta !== 0) {
        lastPosRef.current = current;
        onDragDelta(delta);
      }
    };

    const handleUp = () => {
      lastPosRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={orientation}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={(e) => {
        if (isVertical && e.key === 'ArrowLeft') {
          e.preventDefault();
          onDragDelta(-16);
        } else if (isVertical && e.key === 'ArrowRight') {
          e.preventDefault();
          onDragDelta(16);
        } else if (!isVertical && e.key === 'ArrowUp') {
          e.preventDefault();
          onDragDelta(-16);
        } else if (!isVertical && e.key === 'ArrowDown') {
          e.preventDefault();
          onDragDelta(16);
        }
      }}
      className={`shrink-0 transition-colors hover:bg-[var(--accent)] ${
        isVertical ? 'w-1 cursor-col-resize' : 'h-1 cursor-row-resize'
      }`}
      style={{ backgroundColor: 'var(--border-subtle)' }}
    />
  );
}
