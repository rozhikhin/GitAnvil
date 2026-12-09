import { describe, expect, it, vi } from 'vitest';
import { ManageShelfUseCase } from '@core/branches/application/ManageShelfUseCase';
import { ApplyHunkActionUseCase } from '@core/changes/application/ApplyHunkActionUseCase';
import {
  buildSideBySideRows,
  type DiffLine,
  type FileDiff,
} from '@core/changes/domain/entities/FileDiff';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { isErr, isOk, ok } from '@shared/kernel/result';

function createSampleDiff(): FileDiff {
  const lines: DiffLine[] = [
    { kind: 'context', oldLineNumber: 1, newLineNumber: 1, content: 'line 1' },
    { kind: 'add', oldLineNumber: null, newLineNumber: 2, content: 'line 2 added' },
  ];
  return {
    filePath: 'src/app.ts',
    oldPath: null,
    status: 'modified',
    isBinary: false,
    additions: 1,
    deletions: 0,
    hunks: [
      {
        header: '@@ -1,1 +1,2 @@',
        oldStart: 1,
        oldLines: 1,
        newStart: 1,
        newLines: 2,
        lines,
        sideBySideRows: buildSideBySideRows(lines),
      },
    ],
  };
}

function createMocks() {
  const git: GitRepositoryPort = {
    isValidRepository: vi.fn().mockResolvedValue(ok(true)),
    getRepositoryInfo: vi.fn(),
    getBranches: vi.fn(),
    getTags: vi.fn(),
    getCommitLog: vi.fn(),
    getCommitDetails: vi.fn(),
    getWorkingTreeChanges: vi.fn(),
    getFileDiff: vi.fn().mockResolvedValue(ok(createSampleDiff())),
    getFileHistory: vi.fn(),
    getFileBlame: vi.fn(),
    getShelfEntries: vi.fn(),
    commitChanges: vi.fn(),
    checkout: vi.fn(),
    createBranch: vi.fn(),
    deleteBranch: vi.fn(),
    mergeBranch: vi.fn(),
    rebaseBranch: vi.fn(),
    cherryPickCommit: vi.fn(),
    abortOperation: vi.fn(),
    continueOperation: vi.fn(),
    skipOperation: vi.fn(),
    getInteractiveRebasePlan: vi.fn(),
    executeInteractiveRebase: vi.fn(),
    getConflictDetails: vi.fn(),
    resolveConflict: vi.fn(),
    fetch: vi.fn(),
    pull: vi.fn(),
    push: vi.fn(),
    createShelf: vi.fn().mockResolvedValue(ok({ summary: 'Shelved WIP' })),
    applyShelf: vi.fn().mockResolvedValue(ok({ summary: 'Applied stash@{0}' })),
    dropShelf: vi.fn().mockResolvedValue(ok({ summary: 'Dropped stash@{0}' })),
    applyPatch: vi.fn().mockResolvedValue(ok({ summary: 'Applied patch' })),
    listSubmodules: vi.fn(),
    initSubmodule: vi.fn(),
    updateSubmodule: vi.fn(),
    listWorktrees: vi.fn(),
    addWorktree: vi.fn(),
    removeWorktree: vi.fn(),
  };

  const getWorkspaceSnapshot = {
    execute: vi.fn().mockResolvedValue(
      ok({
        repository: {
          id: 'repo-1',
          name: 'GitAnvil',
          path: '/repos/GitAnvil',
          isDemo: false,
          currentBranch: 'main',
          headCommitHash: 'aaaa1111',
          isDetachedHead: false,
          ahead: 0,
          behind: 0,
        },
        branches: [],
        tags: [],
        commitGraph: [],
        maxGraphLanes: 1,
        changelists: [],
        shelfEntries: [],
        totalChangesCount: 0,
      }),
    ),
  } as unknown as GetWorkspaceSnapshotUseCase;

  return { git, getWorkspaceSnapshot };
}

describe('ManageShelfUseCase & ApplyHunkActionUseCase', () => {
  it('ManageShelfUseCase validates names/IDs and executes create, apply/pop, and drop', async () => {
    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new ManageShelfUseCase(git, getWorkspaceSnapshot);

    const blankName = await useCase.createShelf({
      repoPath: '/repos/GitAnvil',
      name: '   ',
      includeUntracked: true,
    });
    expect(isErr(blankName) && blankName.error.code).toBe('VALIDATION_ERROR');

    const badId = await useCase.applyShelf({
      repoPath: '/repos/GitAnvil',
      shelfId: '--flag',
      pop: false,
    });
    expect(isErr(badId) && badId.error.code).toBe('VALIDATION_ERROR');

    const created = await useCase.createShelf({
      repoPath: '/repos/GitAnvil',
      name: 'WIP: parser',
      paths: ['src/app.ts'],
      includeUntracked: true,
    });
    expect(isOk(created)).toBe(true);
    expect(git.createShelf).toHaveBeenCalledWith('/repos/GitAnvil', {
      name: 'WIP: parser',
      paths: ['src/app.ts'],
      includeUntracked: true,
    });

    const applied = await useCase.applyShelf({
      repoPath: '/repos/GitAnvil',
      shelfId: 'stash@{0}',
      pop: true,
    });
    expect(isOk(applied)).toBe(true);
    expect(git.applyShelf).toHaveBeenCalledWith('/repos/GitAnvil', {
      shelfId: 'stash@{0}',
      pop: true,
    });

    const dropped = await useCase.dropShelf({
      repoPath: '/repos/GitAnvil',
      shelfId: 'stash@{0}',
    });
    expect(isOk(dropped)).toBe(true);
    expect(git.dropShelf).toHaveBeenCalledWith('/repos/GitAnvil', { shelfId: 'stash@{0}' });
  });

  it('ApplyHunkActionUseCase builds scoped patches and invokes applyPatch for stage, unstage, and revert', async () => {
    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new ApplyHunkActionUseCase(git, getWorkspaceSnapshot);

    const stageRes = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      filePath: 'src/app.ts',
      hunkIndex: 0,
      action: 'stage',
      selectedLineIndices: [1],
    });
    expect(isOk(stageRes)).toBe(true);
    expect(git.getFileDiff).toHaveBeenCalledWith('/repos/GitAnvil', 'src/app.ts', {
      scope: 'unstaged',
    });
    expect(git.applyPatch).toHaveBeenCalledWith('/repos/GitAnvil', {
      filePath: 'src/app.ts',
      patch: expect.stringContaining('+line 2 added'),
      cached: true,
      reverse: false,
    });

    const unstageRes = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      filePath: 'src/app.ts',
      hunkIndex: 0,
      action: 'unstage',
    });
    expect(isOk(unstageRes)).toBe(true);
    expect(git.getFileDiff).toHaveBeenCalledWith('/repos/GitAnvil', 'src/app.ts', {
      scope: 'staged',
    });
    expect(git.applyPatch).toHaveBeenLastCalledWith('/repos/GitAnvil', {
      filePath: 'src/app.ts',
      patch: expect.stringContaining('+line 2 added'),
      cached: true,
      reverse: true,
    });

    const revertRes = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      filePath: 'src/app.ts',
      hunkIndex: 0,
      action: 'revert',
    });
    expect(isOk(revertRes)).toBe(true);
    expect(git.applyPatch).toHaveBeenLastCalledWith('/repos/GitAnvil', {
      filePath: 'src/app.ts',
      patch: expect.stringContaining('+line 2 added'),
      cached: false,
      reverse: true,
    });
  });
});
