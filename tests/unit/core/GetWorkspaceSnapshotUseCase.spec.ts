import { describe, expect, it, vi } from 'vitest';
import { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import { CreateCommitUseCase } from '@core/changes/application/CreateCommitUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import type { WorkspaceStorePort } from '@core/repository/domain/ports/WorkspaceStorePort';
import { isErr, isOk, ok } from '@shared/kernel/result';

function createMocks(): { git: GitRepositoryPort; store: WorkspaceStorePort } {
  const git: GitRepositoryPort = {
    isValidRepository: vi.fn().mockResolvedValue(ok(true)),
    getRepositoryInfo: vi.fn().mockResolvedValue(
      ok({
        id: 'repo-1',
        name: 'GitAnvil',
        path: '/repos/GitAnvil',
        isDemo: false,
        currentBranch: 'main',
        headCommitHash: '1234567890abcdef',
        isDetachedHead: false,
        ahead: 1,
        behind: 0,
      }),
    ),
    getBranches: vi.fn().mockResolvedValue(
      ok([
        {
          name: 'main',
          fullName: 'refs/heads/main',
          kind: 'local',
          isHead: true,
          upstream: 'origin/main',
          ahead: 1,
          behind: 0,
          lastCommitHash: '1234567890abcdef',
          isFavorite: true,
        },
      ]),
    ),
    getTags: vi.fn().mockResolvedValue(ok([{ name: 'v0.1.0', targetHash: '1234567890abcdef' }])),
    getCommitLog: vi.fn().mockResolvedValue(
      ok([
        {
          hash: '1234567890abcdef',
          shortHash: '1234567',
          parentHashes: [],
          authorName: 'Alex',
          authorEmail: 'alex@gitanvil.dev',
          authoredAt: '2026-12-09T12:00:00Z',
          subject: 'feat: initial commit',
          body: '',
          refs: [{ name: 'main', kind: 'head' }],
        },
      ]),
    ),
    getCommitDetails: vi.fn(),
    getWorkingTreeChanges: vi.fn().mockResolvedValue(
      ok([
        {
          path: 'src/index.ts',
          oldPath: null,
          status: 'modified',
          staged: false,
          unstaged: true,
          insertions: 2,
          deletions: 1,
        },
      ]),
    ),
    getFileDiff: vi.fn(),
    getFileHistory: vi.fn(),
    getFileBlame: vi.fn(),
    getShelfEntries: vi.fn().mockResolvedValue(ok([])),
    commitChanges: vi.fn().mockResolvedValue(ok('abcdef1234567890')),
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

  const store: WorkspaceStorePort = {
    loadState: vi.fn().mockResolvedValue({
      theme: 'dark',
      uiFontSize: 13,
      activeRepoPath: 'demo://gitanvil',
      openTabs: [],
      recentRepositories: [],
      changelistsByRepo: {},
    }),
    addRecentRepository: vi.fn(),
    saveTabs: vi.fn(),
    setTheme: vi.fn(),
    setUiFontSize: vi.fn(async (s) => s),
    getChangelistState: vi.fn().mockResolvedValue(null),
    saveChangelistState: vi.fn().mockResolvedValue(undefined),
  };

  return { git, store };
}

describe('GetWorkspaceSnapshotUseCase & CreateCommitUseCase', () => {
  it('assembles a complete workspace snapshot with DAG layout and reconciled changelists', async () => {
    const { git, store } = createMocks();
    const useCase = new GetWorkspaceSnapshotUseCase(git, store);

    const res = await useCase.execute('/repos/GitAnvil');
    expect(isOk(res)).toBe(true);
    if (!isOk(res)) return;

    expect(res.value.repository.name).toBe('GitAnvil');
    expect(res.value.commitGraph).toHaveLength(1);
    expect(res.value.commitGraph[0]?.lane).toBe(0);
    expect(res.value.changelists[0]?.files[0]?.path).toBe('src/index.ts');
    expect(res.value.totalChangesCount).toBe(1);
  });

  it('rejects commit with empty message or empty paths before touching GitRepositoryPort', async () => {
    const { git, store } = createMocks();
    const snapshotUseCase = new GetWorkspaceSnapshotUseCase(git, store);
    const commitUseCase = new CreateCommitUseCase(git, snapshotUseCase);

    const badMessage = await commitUseCase.execute({
      repoPath: '/repos/GitAnvil',
      message: '   ',
      paths: ['src/index.ts'],
    });
    expect(isErr(badMessage)).toBe(true);

    const noPaths = await commitUseCase.execute({
      repoPath: '/repos/GitAnvil',
      message: 'feat: valid',
      paths: [],
    });
    expect(isErr(noPaths)).toBe(true);
    expect(git.commitChanges).not.toHaveBeenCalled();
  });

  it('commits selected files and returns refreshed snapshot', async () => {
    const { git, store } = createMocks();
    const snapshotUseCase = new GetWorkspaceSnapshotUseCase(git, store);
    const commitUseCase = new CreateCommitUseCase(git, snapshotUseCase);

    const res = await commitUseCase.execute({
      repoPath: '/repos/GitAnvil',
      message: 'feat: update index',
      paths: ['src/index.ts'],
      amend: false,
    });

    expect(isOk(res)).toBe(true);
    if (isOk(res)) {
      expect(res.value.commitHash).toBe('abcdef1234567890');
      expect(res.value.snapshot.repository.name).toBe('GitAnvil');
    }
    expect(git.commitChanges).toHaveBeenCalledTimes(1);
  });

  it('permits message-only amend commits when amend is true and paths is empty', async () => {
    const { git, store } = createMocks();
    const snapshotUseCase = new GetWorkspaceSnapshotUseCase(git, store);
    const commitUseCase = new CreateCommitUseCase(git, snapshotUseCase);

    const res = await commitUseCase.execute({
      repoPath: '/repos/GitAnvil',
      message: 'feat: amended subject only',
      paths: [],
      amend: true,
    });

    expect(isOk(res)).toBe(true);
    expect(git.commitChanges).toHaveBeenCalledWith('/repos/GitAnvil', {
      message: 'feat: amended subject only',
      paths: [],
      amend: true,
    });
  });
});
