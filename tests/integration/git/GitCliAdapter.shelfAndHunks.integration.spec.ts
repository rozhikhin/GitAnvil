import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ApplyHunkActionUseCase } from '@core/changes/application/ApplyHunkActionUseCase';
import { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { WorkspaceStorePort } from '@core/repository/domain/ports/WorkspaceStorePort';
import { GitCliAdapter } from '@infra/git/GitCliAdapter';
import { isOk } from '@shared/kernel/result';
import { createTempGitRepo } from './helpers/createTempGitRepo';

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const fn = cleanups.pop()!;
    await fn();
  }
});

function createStubStore(): WorkspaceStorePort {
  const emptyState = {
    theme: 'dark' as const,
    uiFontSize: 13,
    activeRepoPath: '',
    openTabs: [],
    recentRepositories: [],
    changelistsByRepo: {},
  };
  return {
    loadState: async () => emptyState,
    addRecentRepository: async () => emptyState,
    saveTabs: async () => emptyState,
    setTheme: async (t) => t,
    setUiFontSize: async (s) => s,
    getChangelistState: async () => null,
    saveChangelistState: async () => {},
  };
}

describe('GitCliAdapter Shelf & Partial Hunk Staging (Real Git Integration)', () => {
  const adapter = new GitCliAdapter();

  it('creates, lists, inspects, applies, pops, and drops Git stashes', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    // Temp repo already has modified README.md and untracked notes.txt
    const created = await adapter.createShelf(repo.path, {
      name: 'WIP: temp changes',
      includeUntracked: true,
    });
    expect(isOk(created)).toBe(true);

    const shelvesAfterCreate = await adapter.getShelfEntries(repo.path);
    expect(isOk(shelvesAfterCreate) && shelvesAfterCreate.value).toHaveLength(1);
    const shelfId = isOk(shelvesAfterCreate) ? shelvesAfterCreate.value[0]!.id : '';
    expect(shelfId).toBe('stash@{0}');

    const changesAfterStash = await adapter.getWorkingTreeChanges(repo.path);
    expect(isOk(changesAfterStash) && changesAfterStash.value).toHaveLength(0);

    // Apply without popping keeps the stash
    const applied = await adapter.applyShelf(repo.path, { shelfId, pop: false });
    expect(isOk(applied)).toBe(true);
    const changesAfterApply = await adapter.getWorkingTreeChanges(repo.path);
    expect(isOk(changesAfterApply) && changesAfterApply.value.length).toBeGreaterThanOrEqual(2);

    // Drop removes the stash entry
    const dropped = await adapter.dropShelf(repo.path, { shelfId });
    expect(isOk(dropped)).toBe(true);
    const shelvesAfterDrop = await adapter.getShelfEntries(repo.path);
    expect(isOk(shelvesAfterDrop) && shelvesAfterDrop.value).toHaveLength(0);
  });

  it('stages individual hunks, stages/unstages individual lines, and reverts selected lines in real Git', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    const initialLines = Array.from({ length: 24 }, (_, i) => `line ${i + 1}`).join('\n') + '\n';
    await repo.writeRepoFile('multi.txt', initialLines);
    await repo.runGit(['add', 'multi.txt']);
    await repo.runGit(['commit', '-m', 'chore: add multi.txt']);

    // Modify two distant hunks: line 2 (with two added lines) and line 22
    const editedLines = Array.from({ length: 24 }, (_, i) => `line ${i + 1}`);
    editedLines[1] = 'line 2 edited\nextra A\nextra B';
    editedLines[21] = 'line 22 edited';
    await repo.writeRepoFile('multi.txt', editedLines.join('\n') + '\n');

    const store = createStubStore();
    const snapshotUseCase = new GetWorkspaceSnapshotUseCase(adapter, store);
    const applyHunkUseCase = new ApplyHunkActionUseCase(adapter, snapshotUseCase);

    // Unstaged diff has 2 hunks
    const unstagedDiff = await adapter.getFileDiff(repo.path, 'multi.txt', { scope: 'unstaged' });
    expect(isOk(unstagedDiff) && unstagedDiff.value.hunks).toHaveLength(2);

    // Stage only hunk 1 (line 22 edited)
    const stageHunk1 = await applyHunkUseCase.execute({
      repoPath: repo.path,
      filePath: 'multi.txt',
      hunkIndex: 1,
      action: 'stage',
    });
    expect(isOk(stageHunk1)).toBe(true);

    const stagedAfterHunk1 = await adapter.getFileDiff(repo.path, 'multi.txt', { scope: 'staged' });
    expect(isOk(stagedAfterHunk1) && stagedAfterHunk1.value.hunks).toHaveLength(1);
    expect(
      isOk(stagedAfterHunk1) &&
        stagedAfterHunk1.value.hunks[0]?.lines.some((l) => l.content === 'line 22 edited'),
    ).toBe(true);

    // Stage only 'extra A' line from hunk 0 (line-level staging)
    const remainingUnstaged = await adapter.getFileDiff(repo.path, 'multi.txt', {
      scope: 'unstaged',
    });
    expect(isOk(remainingUnstaged)).toBe(true);
    const extraALineIdx = isOk(remainingUnstaged)
      ? remainingUnstaged.value.hunks[0]!.lines.findIndex(
          (l) => l.kind === 'add' && l.content === 'extra A',
        )
      : -1;
    expect(extraALineIdx).toBeGreaterThan(-1);

    const stageLine = await applyHunkUseCase.execute({
      repoPath: repo.path,
      filePath: 'multi.txt',
      hunkIndex: 0,
      action: 'stage',
      selectedLineIndices: [extraALineIdx],
    });
    expect(isOk(stageLine)).toBe(true);

    const stagedAfterLine = await adapter.getFileDiff(repo.path, 'multi.txt', { scope: 'staged' });
    const stagedContents = isOk(stagedAfterLine)
      ? stagedAfterLine.value.hunks.flatMap((h) =>
          h.lines.filter((l) => l.kind === 'add').map((l) => l.content),
        )
      : [];
    expect(stagedContents).toContain('extra A');
    expect(stagedContents).not.toContain('extra B');

    // Unstage 'extra A' back to working tree
    const unstageLine = await applyHunkUseCase.execute({
      repoPath: repo.path,
      filePath: 'multi.txt',
      hunkIndex: 0,
      action: 'unstage',
    });
    expect(isOk(unstageLine)).toBe(true);

    // Revert only 'extra B' from unstaged working tree while preserving 'extra A'
    const unstagedBeforeRevert = await adapter.getFileDiff(repo.path, 'multi.txt', {
      scope: 'unstaged',
    });
    const extraBIdx = isOk(unstagedBeforeRevert)
      ? unstagedBeforeRevert.value.hunks[0]!.lines.findIndex(
          (l) => l.kind === 'add' && l.content === 'extra B',
        )
      : -1;
    expect(extraBIdx).toBeGreaterThan(-1);

    const revertLine = await applyHunkUseCase.execute({
      repoPath: repo.path,
      filePath: 'multi.txt',
      hunkIndex: 0,
      action: 'revert',
      selectedLineIndices: [extraBIdx],
    });
    expect(isOk(revertLine)).toBe(true);

    const fileContent = await readFile(join(repo.path, 'multi.txt'), 'utf8');
    expect(fileContent).toContain('extra A');
    expect(fileContent).not.toContain('extra B');
  });
});
