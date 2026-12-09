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

  it('produces identical layouts across incremental computePage chunks vs single-shot compute', () => {
    const commits = generateSyntheticBranchedCommits(1200);
    const full = service.compute(commits);

    const chunkedRows = [];
    let cursor = null;
    let chunkMaxLanes = 1;
    const pageSize = 173;

    for (let offset = 0; offset < commits.length; offset += pageSize) {
      const slice = commits.slice(offset, offset + pageSize);
      const hasMore = offset + pageSize < commits.length;
      const page = service.computePage(slice, {
        cursor,
        hasMore,
        restrictToKnownHashes: !hasMore,
      });
      chunkedRows.push(...page.rows);
      chunkMaxLanes = Math.max(chunkMaxLanes, page.maxLanes);
      cursor = page.cursor;
    }

    expect(cursor).toBeNull();
    expect(chunkMaxLanes).toBe(full.maxLanes);
    expect(chunkedRows).toEqual(full.rows);
  });

  it('scales cleanly to 100,000+ branched commits within interactive performance budget', () => {
    const commits = generateSyntheticBranchedCommits(100_000);
    const start = performance.now();
    const result = service.compute(commits);
    const elapsedMs = performance.now() - start;

    expect(result.rows).toHaveLength(100_000);
    expect(result.maxLanes).toBeGreaterThanOrEqual(2);
    expect(result.rows[0]?.hasIncomingEdge).toBe(false);
    expect(result.rows[99_999]?.edgesToParents).toEqual([]);
    expect(elapsedMs).toBeLessThan(2000);
  });
});

function generateSyntheticBranchedCommits(total: number): Commit[] {
  const commits: Commit[] = new Array<Commit>(total);
  const hashOf = (idx: number) => `c${idx.toString(16).padStart(7, '0')}${'0'.repeat(32)}`;

  for (let i = 0; i < total; i++) {
    const parents: string[] = [];
    if (i + 1 < total) {
      parents.push(hashOf(i + 1));
    }
    // Periodically create merge commits pointing to an older branch tip inside the DAG
    if (i % 25 === 0 && i + 7 < total) {
      parents.push(hashOf(i + 7));
    }
    commits[i] = {
      hash: hashOf(i),
      shortHash: hashOf(i).slice(0, 7),
      parentHashes: parents,
      authorName: 'Scale Tester',
      authorEmail: 'scale@gitanvil.dev',
      authoredAt: '2026-12-09T10:00:00Z',
      subject: `commit ${i}`,
      body: '',
      refs: i === 0 ? [{ name: 'main', kind: 'head' }] : [],
    };
  }
  return commits;
}
