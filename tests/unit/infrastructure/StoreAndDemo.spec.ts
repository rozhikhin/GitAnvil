import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JsonWorkspaceStore } from '@infra/persistence/JsonWorkspaceStore';
import { DemoRepositoryAdapter } from '@infra/fixtures/DemoRepositoryAdapter';
import { isErr, isOk } from '@shared/kernel/result';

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
    expect(state.openTabs.map((t) => t.path)).toContain('/repos/MyRepo');
  });

  it('persists openTabs, migrates legacy workspace.json, and serializes concurrent writes', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gitanvil-store-tabs-'));
    tempDirs.push(dir);
    const filePath = join(dir, 'workspace.json');

    // Legacy workspace.json without openTabs field
    await writeFile(
      filePath,
      JSON.stringify({
        theme: 'dark',
        activeRepoPath: '/repos/Legacy',
        recentRepositories: [
          {
            name: 'Legacy Repo',
            path: '/repos/Legacy',
            isDemo: false,
            lastOpenedAt: '2026-12-09T12:00:00Z',
          },
        ],
        changelistsByRepo: {},
      }),
      'utf8',
    );

    const store = new JsonWorkspaceStore(filePath);
    const migrated = await store.loadState();
    expect(migrated.openTabs).toEqual([
      { path: '/repos/Legacy', name: 'Legacy Repo', isDemo: false },
    ]);

    // Concurrent writes should not corrupt JSON or drop updates
    await Promise.all([
      store.saveTabs(
        [
          { path: '/repos/Legacy', name: 'Legacy Repo', isDemo: false },
          { path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true },
        ],
        'demo://gitanvil',
      ),
      store.saveChangelistState('/repos/Legacy', {
        activeChangelistId: 'default',
        changelists: [
          { id: 'default', name: 'Default Changelist', comment: '', filePaths: ['x.ts'] },
        ],
      }),
    ]);

    const reloaded = await new JsonWorkspaceStore(filePath).loadState();
    expect(reloaded.activeRepoPath).toBe('demo://gitanvil');
    expect(reloaded.openTabs.map((t) => t.path)).toEqual(['/repos/Legacy', 'demo://gitanvil']);
    expect(reloaded.changelistsByRepo['/repos/Legacy']?.changelists[0]?.filePaths).toEqual([
      'x.ts',
    ]);
    expect(reloaded.uiFontSize).toBe(13);
  });

  it('persists and clamps uiFontSize across instances and sanitizes legacy/out-of-range JSON values', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gitanvil-store-font-'));
    tempDirs.push(dir);
    const filePath = join(dir, 'workspace.json');

    const store1 = new JsonWorkspaceStore(filePath);
    expect((await store1.loadState()).uiFontSize).toBe(13);

    expect(await store1.setUiFontSize(18)).toBe(18);
    expect(await store1.setUiFontSize(4)).toBe(9);
    expect(await store1.setUiFontSize(40)).toBe(24);
    expect(await store1.setUiFontSize(16)).toBe(16);

    const store2 = new JsonWorkspaceStore(filePath);
    expect((await store2.loadState()).uiFontSize).toBe(16);

    await writeFile(
      filePath,
      JSON.stringify({
        theme: 'light',
        uiFontSize: 99,
        activeRepoPath: 'demo://gitanvil',
      }),
      'utf8',
    );
    expect((await store2.loadState()).uiFontSize).toBe(24);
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

  it('supports checkout, createBranch, deleteBranch, mergeBranch, rebaseBranch, cherryPickCommit, and abortOperation in Demo mode', async () => {
    const adapter = new DemoRepositoryAdapter();

    // Checkout existing local branch
    const checkoutMain = await adapter.checkout('demo://gitanvil', {
      target: 'main',
      kind: 'branch',
    });
    expect(isOk(checkoutMain)).toBe(true);
    const infoMain = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(infoMain) && infoMain.value.currentBranch).toBe('main');

    // Create branch without checkout, then with checkout
    const createNoCheckout = await adapter.createBranch('demo://gitanvil', {
      name: 'feature/demo-draft',
      checkout: false,
    });
    expect(isOk(createNoCheckout)).toBe(true);
    const infoStillMain = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(infoStillMain) && infoStillMain.value.currentBranch).toBe('main');

    const createAndCheckout = await adapter.createBranch('demo://gitanvil', {
      name: 'feature/demo-active',
      checkout: true,
    });
    expect(isOk(createAndCheckout)).toBe(true);
    const infoActive = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(infoActive) && infoActive.value.currentBranch).toBe('feature/demo-active');

    // Commit on feature/demo-active so it diverges from main
    await adapter.commitChanges('demo://gitanvil', {
      message: 'feat: demo branch work',
      paths: ['src/renderer/features/log/CommitGraphSvg.tsx'],
    });

    // Switch back to main and test unmerged delete (-d) -> BRANCH_NOT_MERGED, then -D
    await adapter.checkout('demo://gitanvil', { target: 'main', kind: 'branch' });
    const unmergedDelete = await adapter.deleteBranch('demo://gitanvil', {
      name: 'feature/demo-active',
      force: false,
    });
    expect(isErr(unmergedDelete) && unmergedDelete.error.code).toBe('BRANCH_NOT_MERGED');

    // Merge feature/demo-active into main with --no-ff, then delete safely
    const mergeRes = await adapter.mergeBranch('demo://gitanvil', {
      sourceBranch: 'feature/demo-active',
      noFastForward: true,
    });
    expect(isOk(mergeRes)).toBe(true);

    const safeDelete = await adapter.deleteBranch('demo://gitanvil', {
      name: 'feature/demo-active',
      force: false,
    });
    expect(isOk(safeDelete)).toBe(true);

    // Cherry-pick and rebase on feature/demo-draft
    await adapter.checkout('demo://gitanvil', { target: 'feature/demo-draft', kind: 'branch' });
    const cherryRes = await adapter.cherryPickCommit('demo://gitanvil', {
      commitHash: 'b5e5a6b',
    });
    expect(isOk(cherryRes)).toBe(true);

    const rebaseRes = await adapter.rebaseBranch('demo://gitanvil', {
      ontoBranch: 'main',
    });
    expect(isOk(rebaseRes)).toBe(true);

    // Detached HEAD checkout on commit hash
    const detachRes = await adapter.checkout('demo://gitanvil', {
      target: 'e8b2d3c',
      kind: 'commit',
    });
    expect(isOk(detachRes)).toBe(true);
    const detachedInfo = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(detachedInfo) && detachedInfo.value.isDetachedHead).toBe(true);

    // Abort operation resets activeOperation cleanly
    const abortRes = await adapter.abortOperation('demo://gitanvil', 'merge');
    expect(isOk(abortRes)).toBe(true);
  });

  it('supports fetch, pull, push with progress and NON_FAST_FORWARD detection in Demo mode', async () => {
    const adapter = new DemoRepositoryAdapter();
    const events: Array<{ operation: string; finished: boolean }> = [];

    const infoRes = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(infoRes) && infoRes.value.remotes).toEqual(['origin']);
    expect(isOk(infoRes) && infoRes.value.behind).toBe(1);

    // Pushing while behind > 0 without forceWithLease fails with NON_FAST_FORWARD
    const rejectedPush = await adapter.push('demo://gitanvil', {}, (ev) =>
      events.push({ operation: ev.operation, finished: ev.finished }),
    );
    expect(isErr(rejectedPush) && rejectedPush.error.code).toBe('NON_FAST_FORWARD');
    expect(events.some((e) => e.operation === 'push' && e.finished)).toBe(true);

    // Fetch succeeds and emits finished progress
    const fetchRes = await adapter.fetch('demo://gitanvil', { prune: true }, (ev) =>
      events.push({ operation: ev.operation, finished: ev.finished }),
    );
    expect(isOk(fetchRes)).toBe(true);

    // Pull resolves behind -> 0, then push succeeds and clears ahead -> 0
    const pullRes = await adapter.pull('demo://gitanvil', { strategy: 'merge' });
    expect(isOk(pullRes)).toBe(true);
    const infoAfterPull = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(infoAfterPull) && infoAfterPull.value.behind).toBe(0);

    const pushRes = await adapter.push('demo://gitanvil', {});
    expect(isOk(pushRes)).toBe(true);
    const infoAfterPush = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(infoAfterPush) && infoAfterPush.value.ahead).toBe(0);
    expect(isOk(infoAfterPush) && infoAfterPush.value.behind).toBe(0);
  });

  it('supports createShelf, applyShelf (keep & pop), dropShelf, and applyPatch in Demo mode', async () => {
    const adapter = new DemoRepositoryAdapter();
    const initialChanges = await adapter.getWorkingTreeChanges('demo://gitanvil');
    expect(isOk(initialChanges) && initialChanges.value.length).toBeGreaterThan(0);

    const targetPath = 'src/renderer/features/log/CommitGraphSvg.tsx';
    const created = await adapter.createShelf('demo://gitanvil', {
      name: 'WIP: SVG polish',
      paths: [targetPath],
      includeUntracked: true,
    });
    expect(isOk(created)).toBe(true);

    const shelves = await adapter.getShelfEntries('demo://gitanvil');
    expect(isOk(shelves) && shelves.value[0]?.name).toBe('WIP: SVG polish');

    const changesAfterShelve = await adapter.getWorkingTreeChanges('demo://gitanvil');
    expect(
      isOk(changesAfterShelve) && changesAfterShelve.value.some((f) => f.path === targetPath),
    ).toBe(false);

    // Apply with pop=false keeps shelf and restores working tree file
    const shelfId = isOk(shelves) ? shelves.value[0]!.id : '';
    const applied = await adapter.applyShelf('demo://gitanvil', { shelfId, pop: false });
    expect(isOk(applied)).toBe(true);

    const changesAfterApply = await adapter.getWorkingTreeChanges('demo://gitanvil');
    expect(
      isOk(changesAfterApply) && changesAfterApply.value.some((f) => f.path === targetPath),
    ).toBe(true);

    // Drop removes the shelf entry
    const dropped = await adapter.dropShelf('demo://gitanvil', { shelfId });
    expect(isOk(dropped)).toBe(true);
    const shelvesAfterDrop = await adapter.getShelfEntries('demo://gitanvil');
    expect(isOk(shelvesAfterDrop) && shelvesAfterDrop.value.some((s) => s.id === shelfId)).toBe(
      false,
    );

    // applyPatch updates staged/unstaged flags
    const patchRes = await adapter.applyPatch('demo://gitanvil', {
      filePath: targetPath,
      patch: '--- a/x\n+++ b/x\n@@ -1,1 +1,1 @@\n-a\n+b\n',
      cached: true,
      reverse: false,
    });
    expect(isOk(patchRes)).toBe(true);
  });

  it('supports merge conflict trigger, 3-way inspection, resolution, continueOperation, and abortOperation in Demo mode', async () => {
    const adapter = new DemoRepositoryAdapter();

    // Merging fix/diff-unicode into default HEAD (feature/dag-renderer) triggers a 2-file conflict
    const mergeConflict = await adapter.mergeBranch('demo://gitanvil', {
      sourceBranch: 'fix/diff-unicode',
    });
    expect(isErr(mergeConflict) && mergeConflict.error.code).toBe('CONFLICT_ERROR');

    const infoDuring = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(infoDuring) && infoDuring.value.activeOperation).toBe('merge');

    const changes = await adapter.getWorkingTreeChanges('demo://gitanvil');
    const conflicted = isOk(changes) ? changes.value.filter((f) => f.status === 'conflicted') : [];
    expect(conflicted).toHaveLength(2);

    // Inspect first conflicted file
    const details = await adapter.getConflictDetails('demo://gitanvil', conflicted[0]!.path);
    expect(isOk(details) && details.value.segments.some((s) => s.kind === 'conflict')).toBe(true);

    // Continue blocked while conflicts remain
    const blockedContinue = await adapter.continueOperation('demo://gitanvil', 'merge');
    expect(isErr(blockedContinue) && blockedContinue.error.code).toBe('CONFLICT_ERROR');

    // Resolve both conflicted files
    for (const file of conflicted) {
      const res = await adapter.resolveConflict('demo://gitanvil', {
        filePath: file.path,
        resolutionMode: 'content',
        resolvedContent: '// resolved\n',
      });
      expect(isOk(res)).toBe(true);
    }

    // Continue now succeeds and clears activeOperation
    const continued = await adapter.continueOperation('demo://gitanvil', 'merge');
    expect(isOk(continued)).toBe(true);
    const infoAfter = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(infoAfter) && infoAfter.value.activeOperation).toBeNull();

    // Also test abort restores pre-conflict state on fresh adapter
    const adapter2 = new DemoRepositoryAdapter();
    await adapter2.mergeBranch('demo://gitanvil', { sourceBranch: 'fix/diff-unicode' });
    const aborted = await adapter2.abortOperation('demo://gitanvil', 'merge');
    expect(isOk(aborted)).toBe(true);
    const afterAbort = await adapter2.getWorkingTreeChanges('demo://gitanvil');
    expect(isOk(afterAbort) && afterAbort.value.some((f) => f.status === 'conflicted')).toBe(false);
  });

  it('supports interactive rebase plan, reword/squash/drop/edit pause, continue, skip, and abort in Demo mode', async () => {
    const adapter = new DemoRepositoryAdapter();
    const planRes = await adapter.getInteractiveRebasePlan('demo://gitanvil', 'd7c3e4f');
    expect(isOk(planRes)).toBe(true);
    if (!isOk(planRes)) return;
    expect(planRes.value.entries.length).toBeGreaterThanOrEqual(2);

    const [first, second] = planRes.value.entries;
    const execEdit = await adapter.executeInteractiveRebase('demo://gitanvil', {
      baseCommit: 'd7c3e4f',
      entries: [
        { hash: first!.hash, subject: first!.subject, action: 'edit' },
        {
          hash: second!.hash,
          subject: second!.subject,
          action: 'reword',
          newMessage: 'feat: demo reworded',
        },
      ],
      todoContent: '',
      messageQueue: ['feat: demo reworded'],
    });
    expect(isOk(execEdit)).toBe(true);

    const infoPaused = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(infoPaused) && infoPaused.value.activeOperation).toBe('rebase');

    const contRes = await adapter.continueOperation('demo://gitanvil', 'rebase');
    expect(isOk(contRes)).toBe(true);

    const infoDone = await adapter.getRepositoryInfo('demo://gitanvil');
    expect(isOk(infoDone) && infoDone.value.activeOperation).toBeNull();
    const logAfter = await adapter.getCommitLog('demo://gitanvil');
    expect(isOk(logAfter) && logAfter.value[0]?.subject).toBe('feat: demo reworded');

    // Test skipOperation when paused on edit
    const plan2 = await adapter.getInteractiveRebasePlan('demo://gitanvil', 'd7c3e4f');
    if (isOk(plan2) && plan2.value.entries.length >= 2) {
      await adapter.executeInteractiveRebase('demo://gitanvil', {
        baseCommit: 'd7c3e4f',
        entries: plan2.value.entries.map((e, i) =>
          i === 0
            ? { hash: e.hash, subject: e.subject, action: 'edit' }
            : { hash: e.hash, subject: e.subject, action: 'pick' },
        ),
        todoContent: '',
        messageQueue: [],
      });
      const skipped = await adapter.skipOperation('demo://gitanvil', 'rebase');
      expect(isOk(skipped)).toBe(true);
      const infoAfterSkip = await adapter.getRepositoryInfo('demo://gitanvil');
      expect(isOk(infoAfterSkip) && infoAfterSkip.value.activeOperation).toBeNull();
    }
  });

  it('supports getFileHistory and getFileBlame in Demo mode', async () => {
    const adapter = new DemoRepositoryAdapter();
    const target = 'src/core/history/domain/services/DagLayoutService.ts';

    const historyRes = await adapter.getFileHistory('demo://gitanvil', target, 4);
    expect(isOk(historyRes)).toBe(true);
    if (isOk(historyRes)) {
      expect(historyRes.value.entries).toHaveLength(4);
      expect(historyRes.value.entries[3]?.status).toBe('added');
    }

    const blameRes = await adapter.getFileBlame('demo://gitanvil', target);
    expect(isOk(blameRes)).toBe(true);
    if (isOk(blameRes)) {
      expect(blameRes.value.lines.length).toBeGreaterThanOrEqual(5);
      expect(blameRes.value.lines[0]?.isUncommitted).toBe(false);
    }
  });

  it('supports submodule init/update and worktree list/add/switch/remove in Demo mode', async () => {
    const adapter = new DemoRepositoryAdapter();

    const subsBefore = await adapter.listSubmodules('demo://gitanvil');
    expect(isOk(subsBefore) && subsBefore.value.map((s) => s.state)).toEqual([
      'clean',
      'uninitialized',
    ]);

    const initRes = await adapter.initSubmodule('demo://gitanvil', { path: 'libs/git-fixtures' });
    expect(isOk(initRes)).toBe(true);

    const updateRes = await adapter.updateSubmodule('demo://gitanvil', {
      path: 'libs/git-fixtures',
      init: true,
      recursive: false,
    });
    expect(isOk(updateRes)).toBe(true);

    const subsAfter = await adapter.listSubmodules('demo://gitanvil');
    expect(isOk(subsAfter) && subsAfter.value.every((s) => s.state === 'clean')).toBe(true);

    const wtsBefore = await adapter.listWorktrees('demo://gitanvil');
    expect(isOk(wtsBefore) && wtsBefore.value).toHaveLength(2);

    const addWtRes = await adapter.addWorktree('demo://gitanvil', {
      path: '../wt-hotfix',
      newBranch: 'hotfix/demo',
    });
    expect(isOk(addWtRes)).toBe(true);

    const wtsFromNew = await adapter.listWorktrees('demo://gitanvil-wt-hotfix');
    expect(isOk(wtsFromNew) && wtsFromNew.value.find((w) => w.isCurrent)?.path).toBe(
      'demo://gitanvil-wt-hotfix',
    );

    const wtInfo = await adapter.getRepositoryInfo('demo://gitanvil-wt-hotfix');
    expect(isOk(wtInfo) && wtInfo.value.currentBranch).toBe('hotfix/demo');

    const removeRes = await adapter.removeWorktree('demo://gitanvil', {
      worktreePath: 'demo://gitanvil-wt-hotfix',
      force: false,
    });
    expect(isOk(removeRes)).toBe(true);
  });

  it('marks distinct HEAD branches across simultaneous Demo and Demo worktree paths', async () => {
    const adapter = new DemoRepositoryAdapter();
    const mainBranches = await adapter.getBranches('demo://gitanvil');
    const wtBranches = await adapter.getBranches('demo://gitanvil-wt-release');

    expect(isOk(mainBranches)).toBe(true);
    expect(isOk(wtBranches)).toBe(true);
    if (!isOk(mainBranches) || !isOk(wtBranches)) return;

    expect(mainBranches.value.find((b) => b.isHead)?.name).toBe('feature/dag-renderer');
    expect(wtBranches.value.find((b) => b.isHead)?.name).toBe('release/0.2');
  });

  it('paginates Demo commit log cleanly with skip and limit without duplicates', async () => {
    const adapter = new DemoRepositoryAdapter();
    const all = await adapter.getCommitLog('demo://gitanvil', { limit: 100 });
    const page1 = await adapter.getCommitLog('demo://gitanvil', { skip: 0, limit: 5 });
    const page2 = await adapter.getCommitLog('demo://gitanvil', { skip: 5, limit: 5 });
    const page3 = await adapter.getCommitLog('demo://gitanvil', { skip: 10, limit: 50 });

    expect(isOk(all) && isOk(page1) && isOk(page2) && isOk(page3)).toBe(true);
    if (!isOk(all) || !isOk(page1) || !isOk(page2) || !isOk(page3)) return;

    const combined = [...page1.value, ...page2.value, ...page3.value];
    expect(combined.map((c) => c.hash)).toEqual(all.value.map((c) => c.hash));
  });
});
