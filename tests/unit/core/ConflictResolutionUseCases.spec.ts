import { describe, expect, it, vi } from 'vitest';
import { IntegrateBranchUseCase } from '@core/branches/application/IntegrateBranchUseCase';
import { GetConflictDetailsUseCase } from '@core/changes/application/GetConflictDetailsUseCase';
import { ResolveConflictUseCase } from '@core/changes/application/ResolveConflictUseCase';
import type { ConflictFileDetails } from '@core/changes/domain/entities/ConflictFile';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { isErr, isOk, ok } from '@shared/kernel/result';

function createMocks() {
  const details: ConflictFileDetails = {
    filePath: 'src/app.ts',
    kind: 'content',
    isBinary: false,
    eol: '\n',
    baseContent: 'const x = 0;\n',
    oursContent: 'const x = 1;\n',
    theirsContent: 'const x = 2;\n',
    workingContent: '<<<<<<< HEAD\nconst x = 1;\n=======\nconst x = 2;\n>>>>>>> feat\n',
    oursLabel: 'HEAD',
    theirsLabel: 'feat',
    segments: [
      {
        kind: 'conflict',
        id: 0,
        oursLabel: 'HEAD',
        theirsLabel: 'feat',
        baseLines: ['const x = 0;'],
        oursLines: ['const x = 1;'],
        theirsLines: ['const x = 2;'],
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
        currentBranch: 'main',
        headCommitHash: 'aaaa111122223333',
        isDetachedHead: false,
        ahead: 0,
        behind: 0,
        activeOperation: 'merge',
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
    continueOperation: vi.fn().mockResolvedValue(ok({ summary: 'Continued merge' })),
    skipOperation: vi.fn(),
    getInteractiveRebasePlan: vi.fn(),
    executeInteractiveRebase: vi.fn(),
    getConflictDetails: vi.fn().mockResolvedValue(ok(details)),
    resolveConflict: vi.fn().mockResolvedValue(ok({ summary: 'Marked src/app.ts as resolved' })),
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

  const snapshotUseCase = {
    execute: vi.fn().mockResolvedValue(ok(snapshot)),
  } as unknown as GetWorkspaceSnapshotUseCase;

  return { git, snapshotUseCase, details };
}

describe('Conflict Resolution & Continue Operation Use Cases', () => {
  it('GetConflictDetailsUseCase validates filePath and delegates to GitRepositoryPort', async () => {
    const { git, details } = createMocks();
    const useCase = new GetConflictDetailsUseCase(git);

    const emptyRes = await useCase.execute({ repoPath: '/repos/GitAnvil', filePath: '   ' });
    expect(isErr(emptyRes) && emptyRes.error.code).toBe('VALIDATION_ERROR');

    const flagRes = await useCase.execute({ repoPath: '/repos/GitAnvil', filePath: '--evil' });
    expect(isErr(flagRes) && flagRes.error.code).toBe('VALIDATION_ERROR');

    const okRes = await useCase.execute({ repoPath: '/repos/GitAnvil', filePath: 'src/app.ts' });
    expect(isOk(okRes)).toBe(true);
    if (isOk(okRes)) {
      expect(okRes.value).toEqual(details);
    }
    expect(git.getConflictDetails).toHaveBeenCalledWith('/repos/GitAnvil', 'src/app.ts');
  });

  it('ResolveConflictUseCase rejects unresolved conflict markers unless allowed, then resolves and refreshes', async () => {
    const { git, snapshotUseCase } = createMocks();
    const useCase = new ResolveConflictUseCase(git, snapshotUseCase);

    const blocked = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      filePath: 'src/app.ts',
      resolutionMode: 'content',
      resolvedContent: '<<<<<<< HEAD\nconst x = 1;\n=======\nconst x = 2;\n>>>>>>> feat\n',
    });
    expect(isErr(blocked) && blocked.error.code).toBe('VALIDATION_ERROR');
    expect(git.resolveConflict).not.toHaveBeenCalled();

    const resolved = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      filePath: 'src/app.ts',
      resolutionMode: 'content',
      resolvedContent: 'const x = 2;\n',
    });
    expect(isOk(resolved)).toBe(true);
    expect(git.resolveConflict).toHaveBeenCalledWith('/repos/GitAnvil', {
      filePath: 'src/app.ts',
      resolutionMode: 'content',
      resolvedContent: 'const x = 2;\n',
    });
    expect(snapshotUseCase.execute).toHaveBeenCalledWith('/repos/GitAnvil');
  });

  it('ResolveConflictUseCase supports delete/ours/theirs modes without resolvedContent', async () => {
    const { git, snapshotUseCase } = createMocks();
    const useCase = new ResolveConflictUseCase(git, snapshotUseCase);

    const delRes = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      filePath: 'assets/logo.png',
      resolutionMode: 'theirs',
    });
    expect(isOk(delRes)).toBe(true);
    expect(git.resolveConflict).toHaveBeenCalledWith('/repos/GitAnvil', {
      filePath: 'assets/logo.png',
      resolutionMode: 'theirs',
    });
  });

  it('IntegrateBranchUseCase.continueOperation blocks when conflicted files remain and succeeds when clean', async () => {
    const { git, snapshotUseCase } = createMocks();
    const useCase = new IntegrateBranchUseCase(git, snapshotUseCase);

    vi.mocked(git.getWorkingTreeChanges).mockResolvedValueOnce(
      ok([
        {
          path: 'src/app.ts',
          oldPath: null,
          status: 'conflicted',
          staged: false,
          unstaged: true,
          insertions: null,
          deletions: null,
        },
      ]),
    );

    const blocked = await useCase.continueOperation({
      repoPath: '/repos/GitAnvil',
      operation: 'merge',
    });
    expect(isErr(blocked) && blocked.error.code).toBe('CONFLICT_ERROR');
    expect(git.continueOperation).not.toHaveBeenCalled();

    vi.mocked(git.getWorkingTreeChanges).mockResolvedValueOnce(
      ok([
        {
          path: 'src/app.ts',
          oldPath: null,
          status: 'modified',
          staged: true,
          unstaged: false,
          insertions: null,
          deletions: null,
        },
      ]),
    );

    const continued = await useCase.continueOperation({
      repoPath: '/repos/GitAnvil',
      operation: 'merge',
    });
    expect(isOk(continued)).toBe(true);
    expect(git.continueOperation).toHaveBeenCalledWith('/repos/GitAnvil', 'merge');
    expect(snapshotUseCase.execute).toHaveBeenCalledWith('/repos/GitAnvil');
  });
});
