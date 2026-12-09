// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CommitGraphSvg } from '@renderer/features/log/CommitGraphSvg';
import type { CommitGraphRowDto } from '@shared/ipc/schemas';

function makeRow(
  hash: string,
  parentHashes: string[],
  overrides: Partial<Omit<CommitGraphRowDto, 'commit'>>,
): CommitGraphRowDto {
  return {
    commit: {
      hash,
      shortHash: hash.slice(0, 7),
      parentHashes,
      authorName: 'Alex',
      authorEmail: 'alex@gitanvil.dev',
      authoredAt: '2026-12-09T12:00:00Z',
      subject: hash,
      body: '',
      refs: [],
    },
    lane: 0,
    colorIndex: 0,
    hasIncomingEdge: true,
    activeLanes: [0],
    passThroughLanes: [],
    convergedFromLanes: [],
    convergedFromSlots: [],
    edgesToParents: [],
    ...overrides,
  };
}

describe('CommitGraphSvg', () => {
  it('draws continuous incoming/outgoing edges without phantom upper lines on tip commits', () => {
    const tipMergeRow = makeRow('m100000', ['c200000', 'f100000'], {
      lane: 0,
      colorIndex: 0,
      hasIncomingEdge: false,
      activeLanes: [0, 1],
      edgesToParents: [
        { fromLane: 0, toLane: 0, colorIndex: 0, kind: 'straight', targetHash: 'c200000' },
        { fromLane: 0, toLane: 1, colorIndex: 1, kind: 'merge-in', targetHash: 'f100000' },
      ],
    });

    const nonTipWithPassThroughRow = makeRow('c200000', ['c100000'], {
      lane: 0,
      colorIndex: 0,
      hasIncomingEdge: true,
      activeLanes: [0, 1],
      passThroughLanes: [{ lane: 1, colorIndex: 1 }],
      edgesToParents: [
        { fromLane: 0, toLane: 0, colorIndex: 0, kind: 'straight', targetHash: 'c100000' },
      ],
    });

    const rootRow = makeRow('c100000', [], {
      lane: 0,
      colorIndex: 0,
      hasIncomingEdge: true,
      activeLanes: [],
      edgesToParents: [],
    });

    // Tip merge row (Row 0): must NOT draw any line starting at y1=0
    const row0 = render(<CommitGraphSvg row={tipMergeRow} maxLanes={2} />);
    const row0Lines = [...row0.container.querySelectorAll('line')];
    expect(row0Lines.some((l) => l.getAttribute('y1') === '0')).toBe(false);
    row0.unmount();

    // Non-tip row (Row 2): must draw incoming line y1=0..14 AND pass-through line on lane 1 with colorIndex 1 (#59A869)
    const row2 = render(<CommitGraphSvg row={nonTipWithPassThroughRow} maxLanes={2} />);
    const row2Lines = [...row2.container.querySelectorAll('line')];
    expect(
      row2Lines.some((l) => l.getAttribute('y1') === '0' && l.getAttribute('y2') === '14'),
    ).toBe(true);
    expect(
      row2Lines.some(
        (l) =>
          l.getAttribute('y1') === '0' &&
          l.getAttribute('y2') === '28' &&
          l.getAttribute('stroke') === '#59A869',
      ),
    ).toBe(true);
    row2.unmount();

    // Root row (Row 3): must draw incoming line y1=0..14 so node is never floating
    const row3 = render(<CommitGraphSvg row={rootRow} maxLanes={2} />);
    const row3Lines = [...row3.container.querySelectorAll('line')];
    expect(
      row3Lines.some((l) => l.getAttribute('y1') === '0' && l.getAttribute('y2') === '14'),
    ).toBe(true);
    row3.unmount();
  });
});
