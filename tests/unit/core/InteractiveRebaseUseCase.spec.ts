import { describe, expect, it, vi } from 'vitest';
import { IntegrateBranchUseCase } from '@core/branches/application/IntegrateBranchUseCase';
import { InteractiveRebaseUseCase } from '@core/branches/application/InteractiveRebaseUseCase';
import type { InteractiveRebasePlan } from '@core/branches/domain/entities/InteractiveRebase';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { isErr, isOk, ok } from '@shared/kernel/result';

function createMocks() {
  const samplePlan: InteractiveRebasePlan = {
    baseCommit: 'aaaa1111',
    branchName: 'feat/rebase',
    entries: [
      {
        hash: 'bbbb2222',
        shortHash: 'bbbb222',
        subject: 'feat: first',
        body: '',
        authorName: 'Tester',
        authoredAt: '2026-12-09T10:00:00Z',
        action: 'pick',
      },
      {
        hash: 'cccc3333',
        shortHash: 'cccc333',
        subject: 'feat: second',
        body: '',
        authorName: 'Tester',
        authoredAt: '2026-12-09T11:00:00Z',
        action: 'pick',
      },
    ],
  };

  const git: GitRepositoryPort = {
    isValidRepository: vi.fn().mockResolvedValue(ok(true)),
    getRepositoryInfo: vi.fn().mockResolvedValue(
      ok({
        id: 'repo-1',
        name: 'GitAnvil',
        path: '/repos/GitAnvil',
        isDemo: false,
        currentBranch: 'feat/rebase',
        headCommitHash: 'cccc3333',
        isDetachedHead: false,
        ahead: 0,
        behind: 0,
        activeOperation: null,
      }),
    ),
    getBranches: vi.fn().mockResolvedValue(ok([])),
    getTags: vi.fn().mockResolvedValue(ok([])),
    getCommitLog: vi.fn().mockResolvedValue(ok([])),
    getCommitDetails: vi.fn(),
    getWorkingTreeChanges: vi.fn().mockResolvedValue(ok([])),
    getFileDiff: vi.fn(),
    getFileHistory: vi.fn(),
    getFileBlame: vi.fn(),
    getShelfEntries: vi.fn().mockResolvedValue(ok([])),
    commitChanges: vi.fn(),
    checkout: vi.fn(),
    createBranch: vi.fn(),
    deleteBranch: vi.fn(),
    mergeBranch: vi.fn(),
    rebaseBranch: vi.fn(),
    cherryPickCommit: vi.fn(),
    abortOperation: vi.fn(),
    continueOperation: vi.fn(),
    skipOperation: vi.fn().mockResolvedValue(ok({ summary: 'Skipped current rebase commit' })),
    getInteractiveRebasePlan: vi.fn().mockResolvedValue(ok(samplePlan)),
    executeInteractiveRebase: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Completed interactive rebase' })),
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
      currentBranch: 'feat/rebase',
      headCommitHash: 'dddd4444',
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

  const snapshotUseCase = {
    execute: vi.fn().mockResolvedValue(ok(snapshot)),
  } as unknown as GetWorkspaceSnapshotUseCase;

  return { git, snapshotUseCase, samplePlan };
}

describe('InteractiveRebaseUseCase & IntegrateBranchUseCase.skipOperation', () => {
  it('getPlan validates baseCommit and returns plan from port', async () => {
    const { git, snapshotUseCase, samplePlan } = createMocks();
    const useCase = new InteractiveRebaseUseCase(git, snapshotUseCase);

    const badBase = await useCase.getPlan({ repoPath: '/repos/GitAnvil', baseCommit: '--evil' });
    expect(isErr(badBase) && badBase.error.code).toBe('VALIDATION_ERROR');
    expect(git.getInteractiveRebasePlan).not.toHaveBeenCalled();

    const planRes = await useCase.getPlan({ repoPath: '/repos/GitAnvil', baseCommit: 'aaaa1111' });
    expect(isOk(planRes)).toBe(true);
    if (isOk(planRes)) {
      expect(planRes.value).toEqual(samplePlan);
    }
  });

  it('execute rejects invalid plans and serializes valid plans with messageQueue', async () => {
    const { git, snapshotUseCase } = createMocks();
    const useCase = new InteractiveRebaseUseCase(git, snapshotUseCase);

    const invalidRes = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      baseCommit: 'aaaa1111',
      entries: [{ hash: 'bbbb2222', subject: 'first', action: 'squash' }],
    });
    expect(isErr(invalidRes) && invalidRes.error.code).toBe('VALIDATION_ERROR');
    expect(git.executeInteractiveRebase).not.toHaveBeenCalled();

    const validRes = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      baseCommit: 'aaaa1111',
      entries: [
        { hash: 'cccc3333', subject: 'feat: second', action: 'reword', newMessage: 'feat: 2nd' },
        { hash: 'bbbb2222', subject: 'feat: first', action: 'fixup' },
      ],
    });
    expect(isOk(validRes)).toBe(true);
    expect(git.executeInteractiveRebase).toHaveBeenCalledWith('/repos/GitAnvil', {
      baseCommit: 'aaaa1111',
      entries: [
        { hash: 'cccc3333', subject: 'feat: second', action: 'reword', newMessage: 'feat: 2nd' },
        { hash: 'bbbb2222', subject: 'feat: first', action: 'fixup' },
      ],
      todoContent: 'reword cccc3333 feat: second\nfixup bbbb2222 feat: first\n',
      messageQueue: ['feat: 2nd'],
    });
    expect(snapshotUseCase.execute).toHaveBeenCalledWith('/repos/GitAnvil');
  });

  it('IntegrateBranchUseCase.skipOperation rejects merge and executes rebase/cherry-pick skip', async () => {
    const { git, snapshotUseCase } = createMocks();
    const useCase = new IntegrateBranchUseCase(git, snapshotUseCase);

    const mergeSkip = await useCase.skipOperation({
      repoPath: '/repos/GitAnvil',
      operation: 'merge',
    });
    expect(isErr(mergeSkip) && mergeSkip.error.code).toBe('VALIDATION_ERROR');
    expect(git.skipOperation).not.toHaveBeenCalled();

    const rebaseSkip = await useCase.skipOperation({
      repoPath: '/repos/GitAnvil',
      operation: 'rebase',
    });
    expect(isOk(rebaseSkip)).toBe(true);
    expect(git.skipOperation).toHaveBeenCalledWith('/repos/GitAnvil', 'rebase');
    expect(snapshotUseCase.execute).toHaveBeenCalledWith('/repos/GitAnvil');
  });
});
