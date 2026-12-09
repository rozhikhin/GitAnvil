import { memo } from 'react';
import type { CommitGraphRowDto } from '@shared/ipc/schemas';

const LANE_COLORS = [
  '#3574F0', // Accent Blue
  '#59A869', // Green
  '#C77D55', // Amber
  '#B57EDC', // Violet
  '#E06C75', // Coral
  '#45B5AA', // Teal
] as const;

const LANE_SPACING = 14;
const PADDING_LEFT = 10;

function laneColor(colorIndex: number): string {
  return LANE_COLORS[colorIndex % LANE_COLORS.length] ?? '#3574F0';
}

interface CommitGraphSvgProps {
  row: CommitGraphRowDto;
  maxLanes: number;
  rowHeight?: number;
}

export const CommitGraphSvg = memo(function CommitGraphSvg({
  row,
  maxLanes,
  rowHeight = 28,
}: CommitGraphSvgProps) {
  const width = Math.max(28, PADDING_LEFT * 2 + Math.max(1, maxLanes - 1) * LANE_SPACING);
  const cy = rowHeight / 2;
  const cx = PADDING_LEFT + row.lane * LANE_SPACING;
  const nodeColor = laneColor(row.colorIndex);
  const hasRefs = row.commit.refs.length > 0;

  return (
    <svg
      width={width}
      height={rowHeight}
      viewBox={`0 0 ${width} ${rowHeight}`}
      className="shrink-0"
      aria-hidden="true"
    >
      {/* Pass-through active lanes already present above this row */}
      {row.passThroughLanes.map((slot) => {
        const x = PADDING_LEFT + slot.lane * LANE_SPACING;
        return (
          <line
            key={`pass-${slot.lane}`}
            x1={x}
            y1={0}
            x2={x}
            y2={rowHeight}
            stroke={laneColor(slot.colorIndex)}
            strokeWidth={1.75}
            strokeOpacity={0.7}
          />
        );
      })}

      {/* Incoming vertical segment into this commit when a lane above expected this commit */}
      {row.hasIncomingEdge && (
        <line x1={cx} y1={0} x2={cx} y2={cy} stroke={nodeColor} strokeWidth={1.85} />
      )}

      {/* Secondary lanes converging from above into this commit */}
      {row.convergedFromSlots.map((slot) => {
        const x1 = PADDING_LEFT + slot.lane * LANE_SPACING;
        return (
          <path
            key={`conv-${slot.lane}`}
            d={`M ${x1} 0 C ${x1} ${cy}, ${cx} ${cy * 0.5}, ${cx} ${cy}`}
            fill="none"
            stroke={laneColor(slot.colorIndex)}
            strokeWidth={1.75}
          />
        );
      })}

      {/* Outgoing edges from this commit to parent commits below */}
      {row.edgesToParents.map((edge, idx) => {
        const x1 = PADDING_LEFT + edge.fromLane * LANE_SPACING;
        const x2 = PADDING_LEFT + edge.toLane * LANE_SPACING;
        const edgeColor = laneColor(edge.colorIndex);

        if (edge.fromLane === edge.toLane) {
          return (
            <line
              key={`edge-${idx}`}
              x1={x1}
              y1={cy}
              x2={x2}
              y2={rowHeight}
              stroke={edgeColor}
              strokeWidth={1.85}
            />
          );
        }

        return (
          <path
            key={`edge-${idx}`}
            d={`M ${x1} ${cy} C ${x1} ${rowHeight * 0.85}, ${x2} ${cy * 1.15}, ${x2} ${rowHeight}`}
            fill="none"
            stroke={edgeColor}
            strokeWidth={1.75}
          />
        );
      })}

      {/* Commit node */}
      <circle
        cx={cx}
        cy={cy}
        r={hasRefs ? 4.2 : 3.4}
        fill={nodeColor}
        stroke="var(--bg-canvas)"
        strokeWidth={1.5}
      />
    </svg>
  );
});
