export const MIN_PANE_SIZE_PX = 50;
export const SPLIT_HANDLE_SIZE_PX = 4;

/**
 * Clamps a resizable pane's pixel width/height down to 50px minimum while reserving
 * at least 50px + split handle width for sibling containers when containerSize > 0.
 */
export function clampPaneSize(
  nextSize: number,
  containerSize: number,
  reservedOtherPx: number = MIN_PANE_SIZE_PX + SPLIT_HANDLE_SIZE_PX,
): number {
  const maxSize =
    containerSize > reservedOtherPx + MIN_PANE_SIZE_PX
      ? containerSize - reservedOtherPx
      : containerSize > 0
        ? Math.max(MIN_PANE_SIZE_PX, containerSize - MIN_PANE_SIZE_PX)
        : 2400;

  return Math.max(MIN_PANE_SIZE_PX, Math.min(maxSize, Math.round(nextSize)));
}

/**
 * Clamps a vertical percentage split so both top and bottom panes stay at least 50px tall.
 */
export function clampPanePercent(nextPct: number, containerSizePx: number): number {
  const minPct =
    containerSizePx > MIN_PANE_SIZE_PX * 2
      ? Math.min(45, (MIN_PANE_SIZE_PX / containerSizePx) * 100)
      : 10;
  const maxPct = 100 - minPct;
  return Math.max(minPct, Math.min(maxPct, nextPct));
}
