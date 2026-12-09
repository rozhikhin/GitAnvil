import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JsonWorkspaceStore } from '@infra/persistence/JsonWorkspaceStore';
import { DemoRepositoryAdapter } from '@infra/fixtures/DemoRepositoryAdapter';
import { isOk } from '@shared/kernel/result';

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe('JsonWorkspaceStore', () => {
  it('persists theme, recent repositories, and changelists across instances', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gitanvil-store-'));
    tempDirs.push(dir);
    const filePath = join(dir, 'workspace.json');

    const store1 = new JsonWorkspaceStore(filePath);
    await store1.setTheme('light');
    await store1.addRecentRepository({
      name: 'MyRepo',
      path: '/repos/MyRepo',
      isDemo: false,
      lastOpenedAt: '2026-12-09T12:00:00Z',
    });
    await store1.saveChangelistState('/repos/MyRepo', {
      activeChangelistId: 'default',
      changelists: [
        { id: 'default', name: 'Default Changelist', comment: '', filePaths: ['a.ts'] },
      ],
    });

    const store2 = new JsonWorkspaceStore(filePath);
    const state = await store2.loadState();
    expect(state.theme).toBe('light');
    expect(state.activeRepoPath).toBe('/repos/MyRepo');
    expect(state.recentRepositories[0]?.name).toBe('MyRepo');

    const cl = await store2.getChangelistState('/repos/MyRepo');
    expect(cl?.changelists[0]?.filePaths).toEqual(['a.ts']);
  });
});

describe('DemoRepositoryAdapter', () => {
  it('provides pre-seeded branches, tags, commits, working tree changes, diffs, and shelf entries', async () => {
    const adapter = new DemoRepositoryAdapter();
    const info = await adapter.getRepositoryInfo('demo://gitanvil');
    const branches = await adapter.getBranches('demo://gitanvil');
    const tags = await adapter.getTags('demo://gitanvil');
    const commits = await adapter.getCommitLog('demo://gitanvil');
    const changes = await adapter.getWorkingTreeChanges('demo://gitanvil');
    const shelf = await adapter.getShelfEntries('demo://gitanvil');

    expect(isOk(info) && info.value.isDemo).toBe(true);
    expect(isOk(branches) && branches.value.length).toBeGreaterThanOrEqual(5);
    expect(isOk(tags) && tags.value.length).toBeGreaterThanOrEqual(2);
    expect(isOk(commits) && commits.value.length).toBeGreaterThanOrEqual(12);
    expect(isOk(changes) && changes.value.length).toBeGreaterThanOrEqual(4);
    expect(isOk(shelf) && shelf.value.length).toBeGreaterThanOrEqual(2);

    const firstChange = isOk(changes) ? changes.value[0]! : null;
    expect(firstChange).not.toBeNull();
    const diff = await adapter.getFileDiff('demo://gitanvil', firstChange!.path);
    expect(isOk(diff) && diff.value.hunks.length).toBeGreaterThan(0);

    // Committing in Demo mode updates the in-memory commit log and clears committed paths
    const commitRes = await adapter.commitChanges('demo://gitanvil', {
      message: 'feat: demo interactive commit',
      paths: [firstChange!.path],
    });
    expect(isOk(commitRes)).toBe(true);

    const nextCommits = await adapter.getCommitLog('demo://gitanvil');
    expect(isOk(nextCommits) && nextCommits.value[0]?.subject).toBe(
      'feat: demo interactive commit',
    );
  });

  it('filters Demo commit log by true parent-pointer ancestry for selected branches', async () => {
    const adapter = new DemoRepositoryAdapter();
    const fixBranchLog = await adapter.getCommitLog('demo://gitanvil', {
      branch: 'fix/diff-unicode',
    });

    expect(isOk(fixBranchLog)).toBe(true);
    if (!isOk(fixBranchLog)) return;

    const subjects = fixBranchLog.value.map((c) => c.subject);
    expect(subjects[0]).toBe('fix(diff): handle CRLF normalization and empty hunks cleanly');
    expect(subjects).toContain('chore: bootstrap GitAnvil repository and OpenSpec configuration');
    // Should NOT include commits from unrelated feature/dag-renderer tip
    expect(subjects).not.toContain('feat(dag): merge lane color palette and bezier curves');
  });

  it('amends HEAD commit in place and previews shelved file diffs in Demo mode', async () => {
    const adapter = new DemoRepositoryAdapter();
    const beforeLog = await adapter.getCommitLog('demo://gitanvil');
    const beforeCount = isOk(beforeLog) ? beforeLog.value.length : 0;

    const amendRes = await adapter.commitChanges('demo://gitanvil', {
      message: 'feat(dag): amended demo commit message',
      paths: [],
      amend: true,
    });
    expect(isOk(amendRes)).toBe(true);

    const afterLog = await adapter.getCommitLog('demo://gitanvil');
    expect(isOk(afterLog) && afterLog.value.length).toBe(beforeCount);
    expect(isOk(afterLog) && afterLog.value[0]?.subject).toBe(
      'feat(dag): amended demo commit message',
    );

    const shelfDiff = await adapter.getFileDiff(
      'demo://gitanvil',
      'src/renderer/features/merge/ThreeWayMergeView.tsx',
      { stashRef: 'shelf-1' },
    );
    expect(isOk(shelfDiff) && shelfDiff.value.hunks.length).toBeGreaterThan(0);
  });
});
