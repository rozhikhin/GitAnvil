import { describe, expect, it, vi } from 'vitest';
import { GetFileBlameUseCase } from '@core/history/application/GetFileBlameUseCase';
import { GetFileHistoryUseCase } from '@core/history/application/GetFileHistoryUseCase';
import type { FileBlameResult } from '@core/history/domain/entities/FileBlame';
import type { FileHistoryResult } from '@core/history/domain/entities/FileHistory';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { isErr, isOk, ok } from '@shared/kernel/result';

function createMocks() {
  const historyResult: FileHistoryResult = {
    filePath: 'src/App.tsx',
    entries: [
      {
        commit: {
          hash: 'aaaa111122223333',
          shortHash: 'aaaa111',
          parentHashes: [],
          authorName: 'Tester',
          authorEmail: 'tester@gitanvil.dev',
          authoredAt: '2026-12-09T10:00:00Z',
          subject: 'feat: init',
          body: '',
          refs: [],
        },
        pathAtCommit: 'src/App.tsx',
        previousPath: null,
        status: 'added',
      },
    ],
  };

  const blameResult: FileBlameResult = {
    filePath: 'src/App.tsx',
    commitHash: null,
    lines: [
      {
        lineNumber: 1,
        originalLineNumber: 1,
        commitHash: 'aaaa111122223333',
        shortHash: 'aaaa111',
        authorName: 'Tester',
        authorEmail: 'tester@gitanvil.dev',
        authoredAt: '2026-12-09T10:00:00Z',
        summary: 'feat: init',
        content: 'export const x = 1;',
        isUncommitted: false,
      },
    ],
  };

  const git: GitRepositoryPort = {
    isValidRepository: vi.fn().mockResolvedValue(ok(true)),
    getRepositoryInfo: vi.fn(),
    getBranches: vi.fn(),
    getTags: vi.fn(),
    getCommitLog: vi.fn(),
    getCommitDetails: vi.fn(),
    getWorkingTreeChanges: vi.fn(),
    getFileDiff: vi.fn(),
    getFileHistory: vi.fn().mockResolvedValue(ok(historyResult)),
    getFileBlame: vi.fn().mockResolvedValue(ok(blameResult)),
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

  return { git, historyResult, blameResult };
}

describe('GetFileHistoryUseCase & GetFileBlameUseCase', () => {
  it('GetFileHistoryUseCase validates filePath and limit bounds, defaulting limit to 100', async () => {
    const { git, historyResult } = createMocks();
    const useCase = new GetFileHistoryUseCase(git);

    const empty = await useCase.execute({ repoPath: '/repos/GitAnvil', filePath: '   ' });
    expect(isErr(empty) && empty.error.code).toBe('VALIDATION_ERROR');

    const flag = await useCase.execute({ repoPath: '/repos/GitAnvil', filePath: '--evil' });
    expect(isErr(flag) && flag.error.code).toBe('VALIDATION_ERROR');

    const badLimit = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      filePath: 'src/App.tsx',
      limit: 0,
    });
    expect(isErr(badLimit) && badLimit.error.code).toBe('VALIDATION_ERROR');

    const res = await useCase.execute({ repoPath: '/repos/GitAnvil', filePath: 'src/App.tsx' });
    expect(isOk(res)).toBe(true);
    if (isOk(res)) {
      expect(res.value).toEqual(historyResult);
    }
    expect(git.getFileHistory).toHaveBeenCalledWith('/repos/GitAnvil', 'src/App.tsx', 100);
  });

  it('GetFileBlameUseCase validates filePath and optional commitHash', async () => {
    const { git, blameResult } = createMocks();
    const useCase = new GetFileBlameUseCase(git);

    const empty = await useCase.execute({ repoPath: '/repos/GitAnvil', filePath: '' });
    expect(isErr(empty) && empty.error.code).toBe('VALIDATION_ERROR');

    const badHash = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      filePath: 'src/App.tsx',
      commitHash: 'not-a-sha!',
    });
    expect(isErr(badHash) && badHash.error.code).toBe('VALIDATION_ERROR');

    const res = await useCase.execute({
      repoPath: '/repos/GitAnvil',
      filePath: 'src/App.tsx',
      commitHash: 'aaaa1111',
    });
    expect(isOk(res)).toBe(true);
    if (isOk(res)) {
      expect(res.value).toEqual(blameResult);
    }
    expect(git.getFileBlame).toHaveBeenCalledWith('/repos/GitAnvil', 'src/App.tsx', 'aaaa1111');
  });
});
