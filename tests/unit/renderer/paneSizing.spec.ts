import { describe, expect, it } from 'vitest';
import {
  MIN_PANE_SIZE_PX,
  SPLIT_HANDLE_SIZE_PX,
  clampPanePercent,
  clampPaneSize,
} from '@renderer/components/paneSizing';

describe('paneSizing helpers', () => {
  it('enforces 50px minimum pane size and reserves 50px + handle for sibling when container width is known', () => {
    expect(MIN_PANE_SIZE_PX).toBe(50);
    expect(SPLIT_HANDLE_SIZE_PX).toBe(4);

    // Shrinks all the way down to 50px
    expect(clampPaneSize(10, 1000)).toBe(50);
    expect(clampPaneSize(50, 1000)).toBe(50);
    expect(clampPaneSize(120, 1000)).toBe(120);

    // Expands up to containerSize - (50 + 4) = 946px
    expect(clampPaneSize(980, 1000)).toBe(946);
    expect(clampPaneSize(946, 1000)).toBe(946);
  });

  it('falls back cleanly when containerSize is 0 (e.g., jsdom layout without measurements)', () => {
    expect(clampPaneSize(20, 0)).toBe(50);
    expect(clampPaneSize(600, 0)).toBe(600);
    expect(clampPaneSize(3000, 0)).toBe(2400);
  });

  it('clamps percentage splits so each pane stays at least 50px', () => {
    // On a 500px tall container, 50px is 10%
    expect(clampPanePercent(4, 500)).toBe(10);
    expect(clampPanePercent(95, 500)).toBe(90);
    expect(clampPanePercent(46, 500)).toBe(46);

    // Fallback on 0px container
    expect(clampPanePercent(5, 0)).toBe(10);
    expect(clampPanePercent(95, 0)).toBe(90);
  });
});
