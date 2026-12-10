import { describe, expect, it, vi } from 'vitest';
import { GetFileDiffUseCase } from '@core/changes/application/GetFileDiffUseCase';
import { ManageChangelistUseCase } from '@core/changes/application/ManageChangelistUseCase';
import { DEFAULT_CHANGELIST_ID } from '@core/changes/domain/aggregates/ChangelistManager';
import type { FileChange } from '@core/changes/domain/entities/FileChange';
import type { FileDiff } from '@core/changes/domain/entities/FileDiff';
import { GetCommitLogUseCase } from '@core/history/application/GetCommitLogUseCase';
import type { Commit } from '@core/history/domain/entities/Commit';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import type {
  PersistedWorkspaceState,
  WorkspaceStorePort,
} from '@core/repository/domain/ports/WorkspaceStorePort';
import { gitCommandError } from '@shared/kernel/errors';
import { err, isErr, isOk, ok } from '@shared/kernel/result';

function createSampleCommit(hash: string, parentHashes: string[] = []): Commit {
  return {
    hash,
    shortHash: hash.slice(0, 7),
    parentHashes,
    authorName: 'Alex Mercer',
    authorEmail: 'alex@gitanvil.dev',
    authoredAt: '2026-12-09T12:00:00Z',
    subject: `commit ${hash.slice(0, 7)}`,
    body: '',
    refs: [],
  };
}

function createPorts(workingFiles: FileChange[] = []): {
  git: GitRepositoryPort;
  store: WorkspaceStorePort;
} {
  let savedChangelists: PersistedWorkspaceState['changelistsByRepo'] = {};

  const git: GitRepositoryPort = {
    isValidRepository: vi.fn().mockResolvedValue(ok(true)),
    getRepositoryInfo: vi.fn(),
    getBranches: vi.fn(),
    getTags: vi.fn(),
    getCommitLog: vi
      .fn()
      .mockResolvedValue(
        ok([
          createSampleCommit('bbbb2222bbbb2222', ['aaaa1111aaaa1111']),
          createSampleCommit('aaaa1111aaaa1111', []),
        ]),
      ),
    getCommitDetails: vi.fn(),
    getWorkingTreeChanges: vi.fn().mockResolvedValue(ok(workingFiles)),
    getFileDiff: vi.fn().mockResolvedValue(
      ok({
        filePath: 'src/a.ts',
        oldPath: null,
        status: 'modified',
        isBinary: false,
        hunks: [],
        additions: 1,
        deletions: 0,
      } satisfies FileDiff),
    ),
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
      changelistsByRepo: savedChangelists,
    }),
    addRecentRepository: vi.fn(),
    saveTabs: vi.fn(),
    setTheme: vi.fn(),
    setUiFontSize: vi.fn(async (s) => s),
    getChangelistState: vi.fn(async (repoPath) => savedChangelists[repoPath] ?? null),
    saveChangelistState: vi.fn(async (repoPath, next) => {
      savedChangelists = { ...savedChangelists, [repoPath]: next };
    }),
  };

  return { git, store };
}

describe('Core Application Use Cases', () => {
  it('GetCommitLogUseCase computes DAG layout and propagates Git errors', async () => {
    const { git } = createPorts();
    const useCase = new GetCommitLogUseCase(git);

    const res = await useCase.execute('/repos/GitAnvil', { branch: 'main', limit: 50 });
    expect(isOk(res)).toBe(true);
    if (isOk(res)) {
      expect(res.value.rows).toHaveLength(2);
      expect(res.value.maxLanes).toBe(1);
    }

    vi.mocked(git.getCommitLog).mockResolvedValueOnce(err(gitCommandError('git log failed')));
    const failRes = await useCase.execute('/repos/GitAnvil');
    expect(isErr(failRes)).toBe(true);
    if (isErr(failRes)) {
      expect(failRes.error.code).toBe('GIT_COMMAND_ERROR');
    }
  });

  it('GetFileDiffUseCase delegates file diff retrieval with commitHash and staged flags', async () => {
    const { git } = createPorts();
    const useCase = new GetFileDiffUseCase(git);

    const res = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      filePath: 'src/a.ts',
      commitHash: 'aaaa1111',
      staged: true,
    });

    expect(isOk(res)).toBe(true);
    expect(git.getFileDiff).toHaveBeenCalledWith('/repos/GitAnvil', 'src/a.ts', {
      commitHash: 'aaaa1111',
      staged: true,
    });
  });

  it('ManageChangelistUseCase creates, moves, activates, and deletes custom changelists cleanly', async () => {
    const fileA: FileChange = {
      path: 'src/a.ts',
      oldPath: null,
      status: 'modified',
      staged: false,
      unstaged: true,
      insertions: 1,
      deletions: 0,
    };
    const { git, store } = createPorts([fileA]);
    const useCase = new ManageChangelistUseCase(git, store);

    const created = await useCase.createChangelist('/repos/GitAnvil', 'UI Polish');
    expect(isOk(created)).toBe(true);
    if (!isOk(created)) return;
    const uiList = created.value.find((cl) => cl.name === 'UI Polish')!;
    expect(uiList).toBeDefined();

    const moved = await useCase.moveFile('/repos/GitAnvil', 'src/a.ts', uiList.id);
    expect(isOk(moved)).toBe(true);
    if (isOk(moved)) {
      expect(moved.value.find((cl) => cl.id === uiList.id)?.files.map((f) => f.path)).toEqual([
        'src/a.ts',
      ]);
    }

    const activated = await useCase.setActive('/repos/GitAnvil', uiList.id);
    expect(isOk(activated) && activated.value.find((cl) => cl.id === uiList.id)?.isActive).toBe(
      true,
    );

    // Deleting Default Changelist is rejected
    const rejectDefault = await useCase.deleteChangelist('/repos/GitAnvil', DEFAULT_CHANGELIST_ID);
    expect(isErr(rejectDefault)).toBe(true);

    // Deleting custom changelist moves files back into Default Changelist
    const deleted = await useCase.deleteChangelist('/repos/GitAnvil', uiList.id);
    expect(isOk(deleted)).toBe(true);
    if (isOk(deleted)) {
      expect(deleted.value).toHaveLength(1);
      expect(deleted.value[0]?.id).toBe(DEFAULT_CHANGELIST_ID);
      expect(deleted.value[0]?.isActive).toBe(true);
      expect(deleted.value[0]?.files.map((f) => f.path)).toEqual(['src/a.ts']);
    }
  });

  it('GetCommitLogUseCase.executePage probes limit+1 and maintains DAG continuity across pages', async () => {
    const c3 = createSampleCommit('33330000', ['22220000']);
    const c2 = createSampleCommit('22220000', ['11110000']);
    const c1 = createSampleCommit('11110000', []);
    const all = [c3, c2, c1];

    const { git } = createPorts();
    vi.mocked(git.getCommitLog).mockImplementation(async (_repo, filter) => {
      const skip = filter?.skip ?? 0;
      const limit = filter?.limit ?? 200;
      return ok(all.slice(skip, skip + limit));
    });

    const useCase = new GetCommitLogUseCase(git);
    const page1 = await useCase.executePage('/repos/GitAnvil', { limit: 2, skip: 0 });
    expect(isOk(page1)).toBe(true);
    if (!isOk(page1)) return;

    expect(git.getCommitLog).toHaveBeenCalledWith('/repos/GitAnvil', { limit: 3, skip: 0 });
    expect(page1.value.rows.map((r) => r.commit.hash)).toEqual(['33330000', '22220000']);
    expect(page1.value.hasMore).toBe(true);
    expect(page1.value.nextSkip).toBe(2);
    expect(page1.value.cursor).not.toBeNull();

    const page2 = await useCase.executePage(
      '/repos/GitAnvil',
      { limit: 2, skip: 2 },
      page1.value.cursor,
    );
    expect(isOk(page2)).toBe(true);
    if (!isOk(page2)) return;

    expect(page2.value.rows).toHaveLength(1);
    expect(page2.value.rows[0]?.commit.hash).toBe('11110000');
    expect(page2.value.rows[0]?.hasIncomingEdge).toBe(true);
    expect(page2.value.hasMore).toBe(false);
    expect(page2.value.nextSkip).toBe(3);
    expect(page2.value.cursor).toBeNull();
  });
});
