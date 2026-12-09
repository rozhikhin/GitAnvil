import { describe, expect, it, vi } from 'vitest';
import { RemoteSyncUseCase } from '@core/branches/application/RemoteSyncUseCase';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { authError, nonFastForwardError } from '@shared/kernel/errors';
import { err, isErr, isOk, ok } from '@shared/kernel/result';

function createMocks(overrides?: {
  remotes?: string[];
  isDetachedHead?: boolean;
  currentBranch?: string | null;
}) {
  const repoInfo = {
    id: 'repo-1',
    name: 'GitAnvil',
    path: '/repos/GitAnvil',
    isDemo: false,
    currentBranch: overrides?.currentBranch !== undefined ? overrides.currentBranch : 'main',
    headCommitHash: 'aaaa111122223333',
    isDetachedHead: overrides?.isDetachedHead ?? false,
    ahead: 1,
    behind: 0,
    activeOperation: null,
    remotes: overrides?.remotes ?? ['origin'],
  };

  const git: GitRepositoryPort = {
    isValidRepository: vi.fn().mockResolvedValue(ok(true)),
    getRepositoryInfo: vi.fn().mockResolvedValue(ok(repoInfo)),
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
    skipOperation: vi.fn(),
    getInteractiveRebasePlan: vi.fn(),
    executeInteractiveRebase: vi.fn(),
    getConflictDetails: vi.fn(),
    resolveConflict: vi.fn(),
    fetch: vi.fn().mockResolvedValue(ok({ summary: 'Fetched from origin' })),
    pull: vi.fn().mockResolvedValue(ok({ summary: 'Pulled origin/main' })),
    push: vi.fn().mockResolvedValue(ok({ summary: 'Pushed main to origin' })),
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

  const getWorkspaceSnapshot = {
    execute: vi.fn().mockResolvedValue(
      ok({
        repository: repoInfo,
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

describe('RemoteSyncUseCase', () => {
  it('validates remote ref, rejects missing remotes with REMOTE_NOT_CONFIGURED, and executes fetch with progress', async () => {
    const { git: noRemoteGit, getWorkspaceSnapshot: snap1 } = createMocks({ remotes: [] });
    const useCaseNoRemote = new RemoteSyncUseCase(noRemoteGit, snap1);
    const missingRes = await useCaseNoRemote.fetch({ repoPath: '/repos/GitAnvil', prune: true });
    expect(isErr(missingRes) && missingRes.error.code).toBe('REMOTE_NOT_CONFIGURED');

    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new RemoteSyncUseCase(git, getWorkspaceSnapshot);

    const badRemote = await useCase.fetch({
      repoPath: '/repos/GitAnvil',
      remote: '--upload-pack=evil',
      prune: true,
    });
    expect(isErr(badRemote) && badRemote.error.code).toBe('VALIDATION_ERROR');
    expect(git.fetch).not.toHaveBeenCalled();

    const onProgress = vi.fn();
    const okRes = await useCase.fetch(
      { repoPath: '/repos/GitAnvil', remote: 'origin', prune: true },
      onProgress,
    );
    expect(isOk(okRes)).toBe(true);
    expect(git.fetch).toHaveBeenCalledWith(
      '/repos/GitAnvil',
      { remote: 'origin', prune: true },
      onProgress,
    );
  });

  it('validates detached HEAD and strategies on pull and propagates AUTH_ERROR', async () => {
    const { git: detachedGit, getWorkspaceSnapshot: snapDetached } = createMocks({
      isDetachedHead: true,
      currentBranch: null,
    });
    const detachedUseCase = new RemoteSyncUseCase(detachedGit, snapDetached);
    const detachedPull = await detachedUseCase.pull({
      repoPath: '/repos/GitAnvil',
      strategy: 'merge',
    });
    expect(isErr(detachedPull) && detachedPull.error.code).toBe('VALIDATION_ERROR');

    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new RemoteSyncUseCase(git, getWorkspaceSnapshot);

    const pullOk = await useCase.pull({
      repoPath: '/repos/GitAnvil',
      strategy: 'rebase',
    });
    expect(isOk(pullOk)).toBe(true);
    expect(git.pull).toHaveBeenCalledWith('/repos/GitAnvil', { strategy: 'rebase' }, undefined);

    vi.mocked(git.pull).mockResolvedValueOnce(err(authError('Authentication failed')));
    const authRes = await useCase.pull({ repoPath: '/repos/GitAnvil', strategy: 'merge' });
    expect(isErr(authRes) && authRes.error.code).toBe('AUTH_ERROR');
  });

  it('validates detached HEAD on push, forwards flags, and propagates NON_FAST_FORWARD', async () => {
    const { git: detachedGit, getWorkspaceSnapshot: snapDetached } = createMocks({
      isDetachedHead: true,
      currentBranch: null,
    });
    const detachedUseCase = new RemoteSyncUseCase(detachedGit, snapDetached);
    const detachedPush = await detachedUseCase.push({ repoPath: '/repos/GitAnvil' });
    expect(isErr(detachedPush) && detachedPush.error.code).toBe('VALIDATION_ERROR');

    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new RemoteSyncUseCase(git, getWorkspaceSnapshot);

    const pushOk = await useCase.push({
      repoPath: '/repos/GitAnvil',
      remote: 'origin',
      branch: 'main',
      setUpstream: true,
      forceWithLease: true,
    });
    expect(isOk(pushOk)).toBe(true);

    vi.mocked(git.push).mockResolvedValueOnce(
      err(nonFastForwardError('Push rejected: non-fast-forward')),
    );
    const rejected = await useCase.push({ repoPath: '/repos/GitAnvil' });
    expect(isErr(rejected) && rejected.error.code).toBe('NON_FAST_FORWARD');
  });
});
