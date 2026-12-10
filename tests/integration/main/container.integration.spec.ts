import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createAppContainer } from '@main/container';
import { isErr, isOk } from '@shared/kernel/result';
import { createTempGitRepo } from '../git/helpers/createTempGitRepo';

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const fn = cleanups.pop()!;
    await fn();
  }
});

describe('Main Composition Root (createAppContainer)', () => {
  it('boots Demo Workspace, manages changelists (create/move/setActive/delete), and persists theme', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.1.0');

    const initRes = await container.getInitialState();
    expect(isOk(initRes)).toBe(true);
    if (!isOk(initRes)) return;

    expect(initRes.value.activeRepoPath).toBe('demo://gitanvil');
    expect(initRes.value.snapshot.changelists.length).toBeGreaterThanOrEqual(2);

    const created = await container.createChangelist('demo://gitanvil', 'Phase 1 Polish');
    expect(isOk(created)).toBe(true);
    if (!isOk(created)) return;

    const newList = created.value.find((cl) => cl.name === 'Phase 1 Polish')!;
    const moved = await container.moveFileToChangelist(
      'demo://gitanvil',
      'src/renderer/features/diff/DiffViewer.tsx',
      newList.id,
    );
    expect(isOk(moved)).toBe(true);
    if (isOk(moved)) {
      expect(moved.value.find((cl) => cl.id === newList.id)?.files.map((f) => f.path)).toContain(
        'src/renderer/features/diff/DiffViewer.tsx',
      );
    }

    const deleted = await container.deleteChangelist('demo://gitanvil', newList.id);
    expect(isOk(deleted)).toBe(true);
    if (isOk(deleted)) {
      expect(deleted.value.some((cl) => cl.id === newList.id)).toBe(false);
    }

    const themeRes = await container.setTheme('light');
    expect(isOk(themeRes) && themeRes.value).toBe('light');
  });

  it('opens a real local Git repository, inspects diffs, commits changes, and switches back to Demo', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-real-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.1.0');

    const openRes = await container.openRepository(repo.path);
    expect(isOk(openRes)).toBe(true);
    if (!isOk(openRes)) return;
    expect(openRes.value.repository.isDemo).toBe(false);
    expect(openRes.value.repository.currentBranch).toBe('main');

    const diffRes = await container.getFileDiff({ repoPath: repo.path, filePath: 'README.md' });
    expect(isOk(diffRes) && diffRes.value.additions).toBe(2);

    const commitRes = await container.commitChanges({
      repoPath: repo.path,
      message: 'docs: commit from container test',
      paths: ['README.md'],
    });
    expect(isOk(commitRes)).toBe(true);
    if (isOk(commitRes)) {
      expect(commitRes.value.snapshot.commitGraph[0]?.commit.subject).toBe(
        'docs: commit from container test',
      );
    }

    const demoRes = await container.switchToDemo();
    expect(isOk(demoRes) && demoRes.value.repository.isDemo).toBe(true);

    const badRepo = await container.openRepository(tempDir);
    expect(isErr(badRepo)).toBe(true);
  });

  it('executes branch operations (create, checkout, merge, delete) end-to-end through createAppContainer', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-branches-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);
    await repo.runGit(['checkout', '--', 'README.md']);
    await rm(join(repo.path, 'notes.txt'), { force: true });

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.1.0');
    const created = await container.createBranch({
      repoPath: repo.path,
      name: 'feat/container-test',
      checkout: true,
    });
    expect(isOk(created)).toBe(true);
    if (isOk(created)) {
      expect(created.value.snapshot.repository.currentBranch).toBe('feat/container-test');
    }

    await repo.writeRepoFile('container.txt', 'container test\n');
    await container.commitChanges({
      repoPath: repo.path,
      message: 'feat: container branch commit',
      paths: ['container.txt'],
    });

    const backMain = await container.checkout({
      repoPath: repo.path,
      target: 'main',
      kind: 'branch',
    });
    expect(isOk(backMain) && backMain.value.snapshot.repository.currentBranch).toBe('main');

    const unmergedDelete = await container.deleteBranch({
      repoPath: repo.path,
      name: 'feat/container-test',
      force: false,
    });
    expect(isErr(unmergedDelete) && unmergedDelete.error.code).toBe('BRANCH_NOT_MERGED');

    const merged = await container.mergeBranch({
      repoPath: repo.path,
      sourceBranch: 'feat/container-test',
      noFastForward: true,
    });
    expect(isOk(merged)).toBe(true);

    const safeDelete = await container.deleteBranch({
      repoPath: repo.path,
      name: 'feat/container-test',
      force: false,
    });
    expect(isOk(safeDelete)).toBe(true);
  });

  it('executes remote sync (fetch, pull, push) with progress callbacks through createAppContainer', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-remote-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.1.0');
    const progress: string[] = [];

    const fetchRes = await container.fetch({ repoPath: 'demo://gitanvil', prune: true }, (ev) =>
      progress.push(`${ev.operation}:${ev.phase}:${ev.finished}`),
    );
    expect(isOk(fetchRes)).toBe(true);
    expect(progress.some((p) => p.startsWith('fetch:') && p.endsWith(':true'))).toBe(true);

    const rejectedPush = await container.push({ repoPath: 'demo://gitanvil' });
    expect(isErr(rejectedPush) && rejectedPush.error.code).toBe('NON_FAST_FORWARD');

    const pullRes = await container.pull({ repoPath: 'demo://gitanvil', strategy: 'merge' });
    expect(isOk(pullRes)).toBe(true);

    const pushRes = await container.push({ repoPath: 'demo://gitanvil' });
    expect(isOk(pushRes)).toBe(true);
    if (isOk(pushRes)) {
      expect(pushRes.value.snapshot.repository.ahead).toBe(0);
      expect(pushRes.value.snapshot.repository.behind).toBe(0);
    }
  });

  it('creates, applies, and drops shelf entries and executes applyHunk through createAppContainer', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-shelf-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.1.0');

    // Stage one hunk of README.md via applyHunk
    const stagedHunk = await container.applyHunk({
      repoPath: repo.path,
      filePath: 'README.md',
      hunkIndex: 0,
      action: 'stage',
    });
    expect(isOk(stagedHunk)).toBe(true);
    if (isOk(stagedHunk)) {
      const readme = stagedHunk.value.snapshot.changelists
        .flatMap((c) => c.files)
        .find((f) => f.path === 'README.md');
      expect(readme?.staged).toBe(true);
    }

    // Create, apply (pop), and verify shelf lifecycle
    const shelved = await container.createShelf({
      repoPath: repo.path,
      name: 'WIP: container shelf',
      includeUntracked: true,
    });
    expect(isOk(shelved)).toBe(true);
    if (isOk(shelved)) {
      expect(shelved.value.snapshot.shelfEntries).toHaveLength(1);
      const popped = await container.applyShelf({
        repoPath: repo.path,
        shelfId: shelved.value.snapshot.shelfEntries[0]!.id,
        pop: true,
      });
      expect(isOk(popped)).toBe(true);
      if (isOk(popped)) {
        expect(popped.value.snapshot.shelfEntries).toHaveLength(0);
      }
    }
  });

  it('inspects, resolves, and continues merge conflicts through createAppContainer', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-conflict-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.2.0');

    const conflictMerge = await container.mergeBranch({
      repoPath: 'demo://gitanvil',
      sourceBranch: 'fix/diff-unicode',
    });
    expect(isErr(conflictMerge) && conflictMerge.error.code).toBe('CONFLICT_ERROR');

    const snap = await container.getSnapshot('demo://gitanvil');
    expect(isOk(snap)).toBe(true);
    if (!isOk(snap)) return;

    const conflicted = snap.value.changelists
      .flatMap((c) => c.files)
      .filter((f) => f.status === 'conflicted');
    expect(conflicted.length).toBeGreaterThan(0);

    const details = await container.getConflictDetails({
      repoPath: 'demo://gitanvil',
      filePath: conflicted[0]!.path,
    });
    expect(isOk(details)).toBe(true);

    for (const file of conflicted) {
      const resolved = await container.resolveConflict({
        repoPath: 'demo://gitanvil',
        filePath: file.path,
        resolutionMode: 'content',
        resolvedContent: '// resolved via container\n',
      });
      expect(isOk(resolved)).toBe(true);
    }

    const continued = await container.continueOperation({
      repoPath: 'demo://gitanvil',
      operation: 'merge',
    });
    expect(isOk(continued)).toBe(true);
    if (isOk(continued)) {
      expect(continued.value.snapshot.repository.activeOperation).toBeNull();
    }
  });

  it('loads and executes interactive rebase plans through createAppContainer', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-rebase-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.2.0');
    const plan = await container.getInteractiveRebasePlan({
      repoPath: 'demo://gitanvil',
      baseCommit: 'd7c3e4f',
    });
    expect(isOk(plan)).toBe(true);
    if (!isOk(plan)) return;

    const rebased = await container.executeInteractiveRebase({
      repoPath: 'demo://gitanvil',
      baseCommit: 'd7c3e4f',
      entries: plan.value.entries.map((e, i) =>
        i === plan.value.entries.length - 1
          ? {
              hash: e.hash,
              subject: e.subject,
              action: 'reword',
              newMessage: 'feat: container reworded',
            }
          : { hash: e.hash, subject: e.subject, action: 'pick' },
      ),
    });
    expect(isOk(rebased)).toBe(true);
    if (isOk(rebased)) {
      expect(rebased.value.snapshot.commitGraph[0]?.commit.subject).toBe(
        'feat: container reworded',
      );
    }
  });

  it('retrieves file history and git blame through createAppContainer', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-history-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.2.0');
    const history = await container.getFileHistory({
      repoPath: repo.path,
      filePath: 'README.md',
    });
    expect(isOk(history) && history.value.entries.length).toBeGreaterThanOrEqual(1);

    const blame = await container.getFileBlame({
      repoPath: repo.path,
      filePath: 'README.md',
    });
    expect(isOk(blame) && blame.value.lines.length).toBeGreaterThanOrEqual(2);
  });

  it('lists submodules and manages worktrees end-to-end through createAppContainer', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-topology-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.2.0');
    const subs = await container.listSubmodules(repo.path);
    expect(isOk(subs) && subs.value).toEqual([]);

    const wtDir = join(tempDir, 'linked-wt');
    const added = await container.addWorktree({
      repoPath: repo.path,
      path: wtDir,
      newBranch: 'feat/container-wt',
    });
    expect(isOk(added)).toBe(true);

    const listed = await container.listWorktrees(repo.path);
    expect(isOk(listed) && listed.value.some((w) => w.branch === 'feat/container-wt')).toBe(true);

    const removed = await container.removeWorktree({
      repoPath: repo.path,
      worktreePath: wtDir,
    });
    expect(isOk(removed)).toBe(true);
  });

  it('persists multi-tab repositories across restarts, prunes removed dirs, and activates/closes tabs', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-tabs-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));
    const workspaceFile = join(tempDir, 'workspace.json');

    const repoA = await createTempGitRepo();
    cleanups.push(repoA.cleanup);
    const repoB = await createTempGitRepo();
    cleanups.push(repoB.cleanup);

    const container1 = createAppContainer(workspaceFile, '0.3.0');
    await container1.getInitialState();
    await container1.openRepository(repoA.path);
    await container1.openRepository(repoB.path);

    // Light activation without full snapshot reload
    const lightSwitch = await container1.activateTab(repoA.path, false);
    expect(isOk(lightSwitch)).toBe(true);
    if (isOk(lightSwitch)) {
      expect(lightSwitch.value.snapshot).toBeNull();
      expect(lightSwitch.value.activeRepoPath).toBe(repoA.path);
      expect(lightSwitch.value.openTabs.map((t) => t.path)).toEqual([
        'demo://gitanvil',
        repoA.path,
        repoB.path,
      ]);
    }

    // Restart with a fresh container -> restores all 3 tabs and activeRepoPath = repoA
    const container2 = createAppContainer(workspaceFile, '0.3.0');
    const restored = await container2.getInitialState();
    expect(isOk(restored)).toBe(true);
    if (!isOk(restored)) return;
    expect(restored.value.activeRepoPath).toBe(repoA.path);
    expect(restored.value.openTabs.map((t) => t.path)).toEqual([
      'demo://gitanvil',
      repoA.path,
      repoB.path,
    ]);
    expect(restored.value.openTabs.find((t) => t.path === repoA.path)?.currentBranch).toBe('main');

    // Delete repoB on disk and restart -> pruned automatically
    await repoB.cleanup();
    const container3 = createAppContainer(workspaceFile, '0.3.0');
    const afterDelete = await container3.getInitialState();
    expect(isOk(afterDelete)).toBe(true);
    if (!isOk(afterDelete)) return;
    expect(afterDelete.value.openTabs.map((t) => t.path)).toEqual(['demo://gitanvil', repoA.path]);

    // Close Demo tab (inactive) -> stays on repoA; close repoA (last local) -> falls back to Demo
    const closeDemo = await container3.closeTab('demo://gitanvil');
    expect(isOk(closeDemo)).toBe(true);
    if (isOk(closeDemo)) {
      expect(closeDemo.value.activeRepoPath).toBe(repoA.path);
      expect(closeDemo.value.openTabs.map((t) => t.path)).toEqual([repoA.path]);
    }

    const closeLastLocal = await container3.closeTab(repoA.path);
    expect(isOk(closeLastLocal)).toBe(true);
    if (isOk(closeLastLocal)) {
      expect(closeLastLocal.value.activeRepoPath).toBe('demo://gitanvil');
      expect(closeLastLocal.value.openTabs.map((t) => t.path)).toEqual(['demo://gitanvil']);
      expect(closeLastLocal.value.snapshot?.repository.isDemo).toBe(true);
    }
  });

  it('loads paginated commit log pages with cursor continuation through createAppContainer', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-pages-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    for (let i = 1; i <= 4; i++) {
      await repo.writeRepoFile(`p-${i}.txt`, `p-${i}\n`);
      await repo.runGit(['add', `p-${i}.txt`]);
      await repo.runGit(['commit', '-m', `feat: page commit ${i}`]);
    }

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.3.0');
    const snapRes = await container.getSnapshot(repo.path, { limit: 2 });
    expect(isOk(snapRes)).toBe(true);
    if (!isOk(snapRes)) return;

    expect(snapRes.value.commitGraph).toHaveLength(2);
    expect(snapRes.value.hasMoreCommits).toBe(true);
    expect(snapRes.value.nextCommitSkip).toBe(2);
    expect(snapRes.value.dagCursor).not.toBeNull();

    const page2 = await container.getCommitLogPage({
      repoPath: repo.path,
      filter: { skip: snapRes.value.nextCommitSkip, limit: 2 },
      cursor: snapRes.value.dagCursor,
    });
    expect(isOk(page2)).toBe(true);
    if (!isOk(page2)) return;

    expect(page2.value.rows).toHaveLength(2);
    expect(page2.value.rows[0]?.hasIncomingEdge).toBe(true);
    expect(page2.value.nextSkip).toBe(4);
  });

  it('returns settings from getInitialState/getSettings and persists uiFontSize across container restarts', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-settings-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));
    const workspaceFile = join(tempDir, 'workspace.json');

    const container1 = createAppContainer(workspaceFile, '0.4.0');
    const initRes = await container1.getInitialState();
    expect(isOk(initRes)).toBe(true);
    if (!isOk(initRes)) return;
    expect(initRes.value.uiFontSize).toBe(13);

    const settings1 = await container1.getSettings();
    expect(isOk(settings1)).toBe(true);
    if (isOk(settings1)) {
      expect(settings1.value).toEqual({ theme: 'dark', uiFontSize: 13 });
    }

    const updatedFont = await container1.setUiFontSize(17);
    expect(isOk(updatedFont) && updatedFont.value).toBe(17);

    const container2 = createAppContainer(workspaceFile, '0.4.0');
    const settings2 = await container2.getSettings();
    expect(isOk(settings2)).toBe(true);
    if (isOk(settings2)) {
      expect(settings2.value).toEqual({ theme: 'dark', uiFontSize: 17 });
    }
  });
});
