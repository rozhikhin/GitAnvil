import { describe, expect, it, vi } from 'vitest';
import { CheckoutUseCase } from '@core/branches/application/CheckoutUseCase';
import { CreateBranchUseCase } from '@core/branches/application/CreateBranchUseCase';
import { DeleteBranchUseCase } from '@core/branches/application/DeleteBranchUseCase';
import { IntegrateBranchUseCase } from '@core/branches/application/IntegrateBranchUseCase';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { branchNotMergedError, conflictError, dirtyWorkingTreeError } from '@shared/kernel/errors';
import { err, isErr, isOk, ok } from '@shared/kernel/result';

function createMocks() {
  const git: GitRepositoryPort = {
    isValidRepository: vi.fn().mockResolvedValue(ok(true)),
    getRepositoryInfo: vi.fn().mockResolvedValue(
      ok({
        id: 'repo-1',
        name: 'GitAnvil',
        path: '/repos/GitAnvil',
        isDemo: false,
        currentBranch: 'main',
        headCommitHash: 'aaaa111122223333',
        isDetachedHead: false,
        ahead: 0,
        behind: 0,
        activeOperation: null,
      }),
    ),
    getBranches: vi.fn().mockResolvedValue(
      ok([
        {
          name: 'main',
          fullName: 'refs/heads/main',
          kind: 'local',
          isHead: true,
          upstream: null,
          ahead: 0,
          behind: 0,
          lastCommitHash: 'aaaa1111',
          isFavorite: true,
        },
        {
          name: 'feature/alpha',
          fullName: 'refs/heads/feature/alpha',
          kind: 'local',
          isHead: false,
          upstream: null,
          ahead: 0,
          behind: 0,
          lastCommitHash: 'bbbb2222',
          isFavorite: false,
        },
      ]),
    ),
    getTags: vi.fn().mockResolvedValue(ok([])),
    getCommitLog: vi.fn().mockResolvedValue(ok([])),
    getCommitDetails: vi.fn(),
    getWorkingTreeChanges: vi.fn().mockResolvedValue(ok([])),
    getFileDiff: vi.fn(),
    getFileHistory: vi.fn(),
    getFileBlame: vi.fn(),
    getShelfEntries: vi.fn().mockResolvedValue(ok([])),
    commitChanges: vi.fn(),
    checkout: vi.fn().mockResolvedValue(ok({ summary: 'Checked out feature/alpha' })),
    createBranch: vi.fn().mockResolvedValue(ok({ summary: 'Created branch feature/new' })),
    deleteBranch: vi.fn().mockResolvedValue(ok({ summary: 'Deleted branch feature/alpha' })),
    mergeBranch: vi.fn().mockResolvedValue(ok({ summary: 'Merged feature/alpha into main' })),
    rebaseBranch: vi.fn().mockResolvedValue(ok({ summary: 'Rebased main onto develop' })),
    cherryPickCommit: vi.fn().mockResolvedValue(ok({ summary: 'Cherry-picked bbbb222' })),
    abortOperation: vi.fn().mockResolvedValue(ok({ summary: 'Aborted merge' })),
    continueOperation: vi.fn(),
    skipOperation: vi.fn(),
    getInteractiveRebasePlan: vi.fn(),
    executeInteractiveRebase: vi.fn(),
    getConflictDetails: vi.fn(),
    resolveConflict: vi.fn(),
    fetch: vi.fn(),
    pull: vi.fn(),
    push: vi.fn(),
    createShelf: vi.fn(),
    applyShelf: vi.fn(),
    dropShelf: vi.fn(),
    applyPatch: vi.fn(),
    listSubmodules: vi.fn(),
    initSubmodule: vi.fn(),
    updateSubmodule: vi.fn(),
    listWorktrees: vi.fn(),
    addWorktree: vi.fn(),
    removeWorktree: vi.fn(),
  };

  const snapshot = {
    repository: {
      id: 'repo-1',
      name: 'GitAnvil',
      path: '/repos/GitAnvil',
      isDemo: false,
      currentBranch: 'main',
      headCommitHash: 'aaaa111122223333',
      isDetachedHead: false,
      ahead: 0,
      behind: 0,
      activeOperation: null,
    },
    branches: [],
    tags: [],
    commitGraph: [],
    maxGraphLanes: 1,
    changelists: [],
    shelfEntries: [],
    totalChangesCount: 0,
  };

  const getWorkspaceSnapshot = {
    execute: vi.fn().mockResolvedValue(ok(snapshot)),
  } as unknown as GetWorkspaceSnapshotUseCase;

  return { git, getWorkspaceSnapshot };
}

describe('Branch Operations Use Cases', () => {
  it('CheckoutUseCase validates targets, executes checkout, and propagates DIRTY_WORKING_TREE', async () => {
    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new CheckoutUseCase(git, getWorkspaceSnapshot);

    const invalid = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      target: '-f',
      kind: 'branch',
    });
    expect(isErr(invalid) && invalid.error.code).toBe('VALIDATION_ERROR');
    expect(git.checkout).not.toHaveBeenCalled();

    const invalidCommit = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      target: 'not-a-hash!',
      kind: 'commit',
    });
    expect(isErr(invalidCommit) && invalidCommit.error.code).toBe('VALIDATION_ERROR');

    const localOk = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      target: 'feature/alpha',
      kind: 'branch',
    });
    expect(isOk(localOk)).toBe(true);
    expect(git.checkout).toHaveBeenCalledWith('/repos/GitAnvil', {
      target: 'feature/alpha',
      kind: 'branch',
    });

    const commitOk = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      target: 'bbbb2222',
      kind: 'commit',
    });
    expect(isOk(commitOk)).toBe(true);

    vi.mocked(git.checkout).mockResolvedValueOnce(
      err(dirtyWorkingTreeError('Working tree has uncommitted changes')),
    );
    const dirtyRes = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      target: 'feature/alpha',
      kind: 'branch',
    });
    expect(isErr(dirtyRes) && dirtyRes.error.code).toBe('DIRTY_WORKING_TREE');
  });

  it('CreateBranchUseCase validates names/startPoint, prevents duplicates, and creates branch', async () => {
    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new CreateBranchUseCase(git, getWorkspaceSnapshot);

    const invalidName = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      name: 'bad..branch',
      checkout: true,
    });
    expect(isErr(invalidName) && invalidName.error.code).toBe('VALIDATION_ERROR');

    const duplicate = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      name: 'main',
      checkout: true,
    });
    expect(isErr(duplicate) && duplicate.error.code).toBe('VALIDATION_ERROR');
    expect(git.createBranch).not.toHaveBeenCalled();

    const invalidStart = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      name: 'feat/x',
      startPoint: '--option',
      checkout: false,
    });
    expect(isErr(invalidStart) && invalidStart.error.code).toBe('VALIDATION_ERROR');

    const created = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      name: 'feature/new',
      startPoint: 'aaaa1111',
      checkout: false,
    });
    expect(isOk(created)).toBe(true);
    expect(git.createBranch).toHaveBeenCalledWith('/repos/GitAnvil', {
      name: 'feature/new',
      startPoint: 'aaaa1111',
      checkout: false,
    });
  });

  it('DeleteBranchUseCase forbids deleting HEAD branch and propagates BRANCH_NOT_MERGED', async () => {
    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new DeleteBranchUseCase(git, getWorkspaceSnapshot);

    const deleteHead = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      name: 'main',
      force: false,
    });
    expect(isErr(deleteHead) && deleteHead.error.code).toBe('VALIDATION_ERROR');
    expect(git.deleteBranch).not.toHaveBeenCalled();

    vi.mocked(git.deleteBranch).mockResolvedValueOnce(err(branchNotMergedError('feature/alpha')));
    const unmerged = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      name: 'feature/alpha',
      force: false,
    });
    expect(isErr(unmerged) && unmerged.error.code).toBe('BRANCH_NOT_MERGED');

    const forced = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      name: 'feature/alpha',
      force: true,
    });
    expect(isOk(forced)).toBe(true);
  });

  it('IntegrateBranchUseCase validates merge, rebase, cherry-pick, abort and propagates CONFLICT_ERROR', async () => {
    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new IntegrateBranchUseCase(git, getWorkspaceSnapshot);

    const selfMerge = await useCase.merge({
      repoPath: '/repos/GitAnvil',
      sourceBranch: 'main',
    });
    expect(isErr(selfMerge) && selfMerge.error.code).toBe('VALIDATION_ERROR');

    const mergeOk = await useCase.merge({
      repoPath: '/repos/GitAnvil',
      sourceBranch: 'feature/alpha',
      noFastForward: true,
    });
    expect(isOk(mergeOk)).toBe(true);

    vi.mocked(git.getRepositoryInfo).mockResolvedValueOnce(
      ok({
        id: 'repo-1',
        name: 'GitAnvil',
        path: '/repos/GitAnvil',
        isDemo: false,
        currentBranch: null,
        headCommitHash: 'aaaa1111',
        isDetachedHead: true,
        ahead: 0,
        behind: 0,
        activeOperation: null,
      }),
    );
    const detachedRebase = await useCase.rebase({
      repoPath: '/repos/GitAnvil',
      ontoBranch: 'main',
    });
    expect(isErr(detachedRebase) && detachedRebase.error.code).toBe('VALIDATION_ERROR');

    vi.mocked(git.rebaseBranch).mockResolvedValueOnce(
      err(conflictError('Rebase conflict in src/index.ts')),
    );
    const rebaseConflict = await useCase.rebase({
      repoPath: '/repos/GitAnvil',
      ontoBranch: 'feature/alpha',
    });
    expect(isErr(rebaseConflict) && rebaseConflict.error.code).toBe('CONFLICT_ERROR');

    const badCherry = await useCase.cherryPick({
      repoPath: '/repos/GitAnvil',
      commitHash: 'xyz',
    });
    expect(isErr(badCherry) && badCherry.error.code).toBe('VALIDATION_ERROR');

    const cherryOk = await useCase.cherryPick({
      repoPath: '/repos/GitAnvil',
      commitHash: 'bbbb2222',
    });
    expect(isOk(cherryOk)).toBe(true);

    const aborted = await useCase.abortOperation({
      repoPath: '/repos/GitAnvil',
      operation: 'merge',
    });
    expect(isOk(aborted)).toBe(true);
    expect(git.abortOperation).toHaveBeenCalledWith('/repos/GitAnvil', 'merge');
  });
});
