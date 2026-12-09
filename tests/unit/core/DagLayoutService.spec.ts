import { describe, expect, it } from 'vitest';
import { DagLayoutService } from '@core/history/domain/services/DagLayoutService';
import type { Commit } from '@core/history/domain/entities/Commit';

function makeCommit(hash: string, parentHashes: string[], subject = hash): Commit {
  return {
    hash,
    shortHash: hash.slice(0, 7),
    parentHashes,
    authorName: 'Alex',
    authorEmail: 'alex@gitanvil.dev',
    authoredAt: '2026-12-09T10:00:00Z',
    subject,
    body: '',
    refs: [],
  };
}

describe('DagLayoutService', () => {
  const service = new DagLayoutService();

  it('handles empty commit history', () => {
    const result = service.compute([]);
    expect(result.rows).toEqual([]);
    expect(result.maxLanes).toBe(1);
  });

  it('places a linear chain on lane 0 with straight edges', () => {
    const commits = [
      makeCommit('c300000', ['c200000']),
      makeCommit('c200000', ['c100000']),
      makeCommit('c100000', []),
    ];

    const result = service.compute(commits);
    expect(result.maxLanes).toBe(1);
    expect(result.rows.map((r) => r.lane)).toEqual([0, 0, 0]);
    expect(result.rows[0]?.edgesToParents).toEqual([
      {
        fromLane: 0,
        toLane: 0,
        colorIndex: 0,
        kind: 'straight',
        targetHash: 'c200000',
      },
    ]);
    expect(result.rows[2]?.edgesToParents).toEqual([]);
  });

  it('allocates distinct parallel lanes for branches and merges cleanly', () => {
    // Topology (newest first):
    // m1 (main merge of c2 and f1)
    // f1 (feature branch from c1)
    // c2 (main commit from c1)
    // c1 (root)
    const commits = [
      makeCommit('m100000', ['c200000', 'f100000'], 'Merge feature into main'),
      makeCommit('f100000', ['c100000'], 'feat: branch commit'),
      makeCommit('c200000', ['c100000'], 'chore: main commit'),
      makeCommit('c100000', [], 'init'),
    ];

    const result = service.compute(commits);
    expect(result.maxLanes).toBeGreaterThanOrEqual(2);

    const mergeRow = result.rows[0]!;
    expect(mergeRow.lane).toBe(0);
    expect(mergeRow.hasIncomingEdge).toBe(false);
    expect(mergeRow.passThroughLanes).toEqual([]);
    expect(mergeRow.edgesToParents).toHaveLength(2);
    expect(mergeRow.edgesToParents[0]?.kind).toBe('straight');
    expect(mergeRow.edgesToParents[1]?.kind).toBe('merge-in');
    expect(mergeRow.edgesToParents[1]?.toLane).not.toBe(mergeRow.lane);

    const featureRow = result.rows[1]!;
    const mainRow = result.rows[2]!;
    expect(featureRow.lane).toBe(mergeRow.edgesToParents[1]?.toLane);
    expect(featureRow.hasIncomingEdge).toBe(true);
    expect(featureRow.passThroughLanes).toEqual([{ lane: 0, colorIndex: 0 }]);
    expect(mainRow.lane).toBe(0);
    expect(mainRow.hasIncomingEdge).toBe(true);
    expect(mainRow.passThroughLanes).toEqual([
      { lane: 1, colorIndex: mergeRow.edgesToParents[1]!.colorIndex },
    ]);

    const rootRow = result.rows[3]!;
    expect(rootRow.lane).toBe(0);
    expect(rootRow.hasIncomingEdge).toBe(true);
    expect(rootRow.convergedFromSlots).toEqual([
      { lane: 1, colorIndex: mergeRow.edgesToParents[1]!.colorIndex },
    ]);
  });

  it('keeps deterministic lane assignments across repeated runs', () => {
    const commits = [
      makeCommit('a400000', ['a300000', 'b200000']),
      makeCommit('b200000', ['b100000']),
      makeCommit('a300000', ['a100000']),
      makeCommit('b100000', ['a100000']),
      makeCommit('a100000', []),
    ];

    const first = service.compute(commits);
    const second = service.compute(commits);
    expect(first).toEqual(second);
  });
});
