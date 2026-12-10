import { describe, expect, it, vi } from 'vitest';
import { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import { ManageWorkspaceTabsUseCase } from '@core/repository/application/ManageWorkspaceTabsUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import type {
  PersistedWorkspaceState,
  WorkspaceStorePort,
} from '@core/repository/domain/ports/WorkspaceStorePort';
import { DEMO_REPO_NAME, DEMO_REPO_PATH } from '@core/repository/domain/value-objects/RepoPath';
import { notAGitRepositoryError } from '@shared/kernel/errors';
import { err, isErr, isOk, ok } from '@shared/kernel/result';

function createTabTestDeps(initial?: Partial<PersistedWorkspaceState>) {
  let state: PersistedWorkspaceState = {
    theme: 'dark',
    uiFontSize: 13,
    activeRepoPath: DEMO_REPO_PATH,
    openTabs: [{ path: DEMO_REPO_PATH, name: DEMO_REPO_NAME, isDemo: true }],
    recentRepositories: [],
    changelistsByRepo: {},
    ...initial,
  };

  const git: GitRepositoryPort = {
    isValidRepository: vi.fn().mockResolvedValue(ok(true)),
    getRepositoryInfo: vi.fn().mockImplementation(async (repoPath: string) =>
      ok({
        id: repoPath,
        name:
          repoPath === DEMO_REPO_PATH ? DEMO_REPO_NAME : (repoPath.split('/').pop() ?? repoPath),
        path: repoPath,
        isDemo: repoPath.startsWith('demo://'),
        currentBranch: 'main',
        headCommitHash: 'aaaa1111',
        isDetachedHead: false,
        ahead: 0,
        behind: 0,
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
    loadState: vi.fn(async () => state),
    addRecentRepository: vi.fn(async (record) => {
      const existing = state.openTabs.some((t) => t.path === record.path);
      const nextTabs = existing
        ? state.openTabs.map((t) =>
            t.path === record.path
              ? { path: record.path, name: record.name, isDemo: record.isDemo }
              : t,
          )
        : [...state.openTabs, { path: record.path, name: record.name, isDemo: record.isDemo }];
      state = {
        ...state,
        activeRepoPath: record.path,
        openTabs: nextTabs,
        recentRepositories: [
          record,
          ...state.recentRepositories.filter((r) => r.path !== record.path),
        ],
      };
      return state;
    }),
    saveTabs: vi.fn(async (openTabs, activeRepoPath) => {
      state = { ...state, openTabs: [...openTabs], activeRepoPath };
      return state;
    }),
    setTheme: vi.fn(),
    setUiFontSize: vi.fn(async (s) => s),
    getChangelistState: vi.fn().mockResolvedValue(null),
    saveChangelistState: vi.fn().mockResolvedValue(undefined),
  };

  const getSnapshot = new GetWorkspaceSnapshotUseCase(git, store);
  const useCase = new ManageWorkspaceTabsUseCase(getSnapshot, store);
  return { git, store, useCase, getState: () => state };
}

describe('ManageWorkspaceTabsUseCase', () => {
  it('opens a valid repository into a new tab and rejects non-git directories without mutating tabs', async () => {
    const { git, store, useCase, getState } = createTabTestDeps();

    const openRes = await useCase.openTab('/repos/alpha/');
    expect(isOk(openRes)).toBe(true);
    expect(getState().activeRepoPath).toBe('/repos/alpha');
    expect(getState().openTabs.map((t) => t.path)).toEqual([DEMO_REPO_PATH, '/repos/alpha']);

    vi.mocked(git.isValidRepository).mockResolvedValueOnce(
      err(notAGitRepositoryError('/tmp/not-git')),
    );
    const badRes = await useCase.openTab('/tmp/not-git');
    expect(isErr(badRes) && badRes.error.code).toBe('NOT_A_GIT_REPOSITORY');
    expect(getState().activeRepoPath).toBe('/repos/alpha');
    expect(store.addRecentRepository).toHaveBeenCalledTimes(1);
  });

  it('activates a tab with or without reloading snapshot', async () => {
    const { git, useCase, getState } = createTabTestDeps({
      openTabs: [
        { path: DEMO_REPO_PATH, name: DEMO_REPO_NAME, isDemo: true },
        { path: '/repos/alpha', name: 'alpha', isDemo: false },
      ],
      activeRepoPath: DEMO_REPO_PATH,
    });

    const lightSwitch = await useCase.activateTab('/repos/alpha', { loadSnapshot: false });
    expect(isOk(lightSwitch)).toBe(true);
    if (isOk(lightSwitch)) {
      expect(lightSwitch.value.snapshot).toBeNull();
      expect(lightSwitch.value.activeRepoPath).toBe('/repos/alpha');
    }
    expect(git.getRepositoryInfo).not.toHaveBeenCalled();
    expect(getState().activeRepoPath).toBe('/repos/alpha');

    const fullSwitch = await useCase.activateTab(DEMO_REPO_PATH, { loadSnapshot: true });
    expect(isOk(fullSwitch)).toBe(true);
    if (isOk(fullSwitch)) {
      expect(fullSwitch.value.snapshot?.repository.path).toBe(DEMO_REPO_PATH);
      expect(fullSwitch.value.activeRepoPath).toBe(DEMO_REPO_PATH);
    }
  });

  it('closes tabs and loads fallback snapshot when closing the active or last local tab', async () => {
    const { git, useCase, getState } = createTabTestDeps({
      openTabs: [
        { path: '/repos/alpha', name: 'alpha', isDemo: false },
        { path: '/repos/beta', name: 'beta', isDemo: false },
      ],
      activeRepoPath: '/repos/alpha',
    });

    // Closing inactive tab does not reload snapshot
    const closeInactive = await useCase.closeTab('/repos/beta');
    expect(isOk(closeInactive)).toBe(true);
    if (isOk(closeInactive)) {
      expect(closeInactive.value.snapshot).toBeNull();
      expect(closeInactive.value.activeRepoPath).toBe('/repos/alpha');
      expect(closeInactive.value.openTabs).toHaveLength(1);
    }
    expect(git.getRepositoryInfo).not.toHaveBeenCalled();

    // Closing last local tab falls back to Demo and loads Demo snapshot
    const closeLast = await useCase.closeTab('/repos/alpha');
    expect(isOk(closeLast)).toBe(true);
    if (isOk(closeLast)) {
      expect(closeLast.value.activeRepoPath).toBe(DEMO_REPO_PATH);
      expect(closeLast.value.openTabs.map((t) => t.path)).toEqual([DEMO_REPO_PATH]);
      expect(closeLast.value.snapshot?.repository.path).toBe(DEMO_REPO_PATH);
    }
    expect(getState().activeRepoPath).toBe(DEMO_REPO_PATH);
  });
});
