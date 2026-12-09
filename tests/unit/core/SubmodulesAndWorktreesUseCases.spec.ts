import { describe, expect, it, vi } from 'vitest';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import { ManageSubmodulesUseCase } from '@core/repository/application/ManageSubmodulesUseCase';
import { ManageWorktreesUseCase } from '@core/repository/application/ManageWorktreesUseCase';
import type { SubmoduleInfo } from '@core/repository/domain/entities/SubmoduleInfo';
import type { WorktreeInfo } from '@core/repository/domain/entities/WorktreeInfo';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { isErr, ok } from '@shared/kernel/result';

describe('ManageSubmodulesUseCase & ManageWorktreesUseCase', () => {
  const sampleSubmodules: SubmoduleInfo[] = [
    {
      name: 'design-tokens',
      path: 'libs/design-tokens',
      url: 'https://example.com/design-tokens.git',
      commitHash: '1111222233334444555566667777888899990000',
      shortHash: '1111222',
      state: 'uninitialized',
      describe: null,
    },
  ];

  const sampleWorktrees: WorktreeInfo[] = [
    {
      path: '/repos/GitAnvil',
      name: 'GitAnvil',
      headCommitHash: 'aaaa111122223333444455556666777788889999',
      shortHash: 'aaaa111',
      branch: 'main',
      isBare: false,
      isDetached: false,
      isMain: true,
      isCurrent: true,
      isLocked: false,
      lockReason: null,
      isPrunable: false,
      prunableReason: null,
    },
  ];

  function createMocks() {
    const git: GitRepositoryPort = {
      isValidRepository: vi.fn().mockResolvedValue(ok(true)),
      getRepositoryInfo: vi.fn(),
      getBranches: vi.fn(),
      getTags: vi.fn(),
      getCommitLog: vi.fn(),
      getCommitDetails: vi.fn(),
      getWorkingTreeChanges: vi.fn(),
      getFileDiff: vi.fn(),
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
      listSubmodules: vi.fn().mockResolvedValue(ok(sampleSubmodules)),
      initSubmodule: vi.fn().mockResolvedValue(ok({ summary: 'Initialized submodule' })),
      updateSubmodule: vi.fn().mockResolvedValue(ok({ summary: 'Updated submodules' })),
      listWorktrees: vi.fn().mockResolvedValue(ok(sampleWorktrees)),
      addWorktree: vi.fn().mockResolvedValue(ok({ summary: 'Added worktree' })),
      removeWorktree: vi.fn().mockResolvedValue(ok({ summary: 'Removed worktree' })),
    };

    const snapshot = {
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

  it('validates submodule paths and executes list/init/update', async () => {
    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new ManageSubmodulesUseCase(git, getWorkspaceSnapshot);

    const listRes = await useCase.list('/repos/GitAnvil/');
    expect(isErr(listRes)).toBe(false);
    expect(git.listSubmodules).toHaveBeenCalledWith('/repos/GitAnvil');

    const escapeRes = await useCase.init({ repoPath: '/repos/GitAnvil', path: '../outside' });
    expect(isErr(escapeRes)).toBe(true);
    if (isErr(escapeRes)) {
      expect(escapeRes.error.code).toBe('VALIDATION_ERROR');
    }

    const absRes = await useCase.update({
      repoPath: '/repos/GitAnvil',
      path: 'C:\\outside',
      init: true,
    });
    expect(isErr(absRes)).toBe(true);

    const flagRes = await useCase.init({ repoPath: '/repos/GitAnvil', path: '--upload-pack' });
    expect(isErr(flagRes)).toBe(true);

    const initRes = await useCase.init({
      repoPath: '/repos/GitAnvil',
      path: 'libs\\design-tokens/',
    });
    expect(isErr(initRes)).toBe(false);
    expect(git.initSubmodule).toHaveBeenCalledWith('/repos/GitAnvil', {
      path: 'libs/design-tokens',
    });

    const updateRes = await useCase.update({
      repoPath: '/repos/GitAnvil',
      init: true,
      recursive: true,
    });
    expect(isErr(updateRes)).toBe(false);
    expect(git.updateSubmodule).toHaveBeenCalledWith('/repos/GitAnvil', {
      init: true,
      recursive: true,
    });
  });

  it('validates worktree add/remove rules and blocks removing the active worktree', async () => {
    const { git, getWorkspaceSnapshot } = createMocks();
    const useCase = new ManageWorktreesUseCase(git, getWorkspaceSnapshot);

    const listRes = await useCase.list('/repos/GitAnvil');
    expect(isErr(listRes)).toBe(false);
    expect(git.listWorktrees).toHaveBeenCalledWith('/repos/GitAnvil');

    const badCombo = await useCase.add({
      repoPath: '/repos/GitAnvil',
      path: '../wt-detach',
      newBranch: 'feat/wt',
      detach: true,
    });
    expect(isErr(badCombo)).toBe(true);

    const badBranch = await useCase.add({
      repoPath: '/repos/GitAnvil',
      path: '../wt-bad',
      newBranch: 'feat invalid',
    });
    expect(isErr(badBranch)).toBe(true);

    const badPath = await useCase.add({
      repoPath: '/repos/GitAnvil',
      path: '-weird',
      newBranch: 'feat/ok',
    });
    expect(isErr(badPath)).toBe(true);

    const addRes = await useCase.add({
      repoPath: '/repos/GitAnvil',
      path: '../wt-release',
      newBranch: 'feat/release-prep',
      branch: 'main',
    });
    expect(isErr(addRes)).toBe(false);
    expect(git.addWorktree).toHaveBeenCalledWith('/repos/GitAnvil', {
      path: '../wt-release',
      branch: 'main',
      newBranch: 'feat/release-prep',
    });

    const selfRemove = await useCase.remove({
      repoPath: 'C:\\Repos\\GitAnvil\\',
      worktreePath: 'c:/Repos/GitAnvil',
    });
    expect(isErr(selfRemove)).toBe(true);
    if (isErr(selfRemove)) {
      expect(selfRemove.error.code).toBe('VALIDATION_ERROR');
    }

    const removeRes = await useCase.remove({
      repoPath: '/repos/GitAnvil',
      worktreePath: '/repos/wt-release/',
      force: true,
    });
    expect(isErr(removeRes)).toBe(false);
    expect(git.removeWorktree).toHaveBeenCalledWith('/repos/GitAnvil', {
      worktreePath: '/repos/wt-release',
      force: true,
    });
  });
});
