// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@renderer/App';
import { useWorkspaceStore } from '@renderer/state/useWorkspaceStore';
import type { GitAnvilApi } from '@shared/ipc/api';
import type {
  InitialWorkspaceStateDto,
  RemoteProgressEventDto,
  WorkspaceSettingsDto,
  WorkspaceSnapshotDto,
} from '@shared/ipc/schemas';
import { branchNotMergedError, nonFastForwardError } from '@shared/kernel/errors';
import { err, ok } from '@shared/kernel/result';

const sampleSnapshot: WorkspaceSnapshotDto = {
  repository: {
    id: 'demo-gitanvil',
    name: 'GitAnvil Demo',
    path: 'demo://gitanvil',
    isDemo: true,
    currentBranch: 'main',
    headCommitHash: 'aaaa1111',
    isDetachedHead: false,
    ahead: 1,
    behind: 0,
    remotes: ['origin'],
  },
  branches: [
    {
      name: 'main',
      fullName: 'refs/heads/main',
      kind: 'local',
      isHead: true,
      upstream: 'origin/main',
      ahead: 1,
      behind: 0,
      lastCommitHash: 'aaaa1111',
      isFavorite: true,
    },
  ],
  tags: [{ name: 'v0.1.0', targetHash: 'aaaa1111' }],
  commitGraph: [
    {
      commit: {
        hash: 'aaaa1111',
        shortHash: 'aaaa111',
        parentHashes: [],
        authorName: 'Alex Mercer',
        authorEmail: 'alex@gitanvil.dev',
        authoredAt: '2026-12-09T12:00:00Z',
        subject: 'feat: initial seeded commit',
        body: '',
        refs: [{ name: 'main', kind: 'head' }],
      },
      lane: 0,
      colorIndex: 0,
      hasIncomingEdge: false,
      activeLanes: [],
      passThroughLanes: [],
      convergedFromLanes: [],
      convergedFromSlots: [],
      edgesToParents: [],
    },
  ],
  maxGraphLanes: 1,
  changelists: [
    {
      id: 'default',
      name: 'Default Changelist',
      isDefault: true,
      isActive: true,
      comment: '',
      files: [
        {
          path: 'src/App.tsx',
          oldPath: null,
          status: 'modified',
          staged: false,
          unstaged: true,
          insertions: 4,
          deletions: 1,
        },
      ],
    },
  ],
  shelfEntries: [
    {
      id: 'shelf-1',
      name: 'WIP: interactive rebase',
      branchName: 'main',
      createdAt: '2026-12-09T11:00:00Z',
      files: [],
    },
  ],
  totalChangesCount: 1,
};

function installMockBridge(): GitAnvilApi & {
  emitProgress: (event: RemoteProgressEventDto) => void;
  emitSettingsChanged: (settings: WorkspaceSettingsDto) => void;
} {
  let progressListener: ((event: RemoteProgressEventDto) => void) | null = null;
  let settingsListener: ((settings: WorkspaceSettingsDto) => void) | null = null;
  const initial: InitialWorkspaceStateDto = {
    appVersion: '0.1.0',
    theme: 'dark',
    uiFontSize: 13,
    activeRepoPath: 'demo://gitanvil',
    openTabs: [
      {
        path: 'demo://gitanvil',
        name: 'GitAnvil Demo',
        isDemo: true,
        currentBranch: 'main',
      },
    ],
    recentRepositories: [
      {
        name: 'GitAnvil Demo',
        path: 'demo://gitanvil',
        isDemo: true,
        lastOpenedAt: '2026-12-09T12:00:00Z',
      },
    ],
    snapshot: sampleSnapshot,
  };

  const api: GitAnvilApi = {
    getInitialState: vi.fn().mockResolvedValue(ok(initial)),
    openRepository: vi.fn().mockResolvedValue(ok(sampleSnapshot)),
    activateTab: vi.fn().mockResolvedValue(
      ok({
        openTabs: initial.openTabs,
        activeRepoPath: 'demo://gitanvil',
        snapshot: null,
      }),
    ),
    closeTab: vi.fn().mockResolvedValue(
      ok({
        openTabs: initial.openTabs,
        activeRepoPath: 'demo://gitanvil',
        snapshot: null,
      }),
    ),
    selectDirectory: vi.fn().mockResolvedValue(ok(null)),
    switchToDemo: vi.fn().mockResolvedValue(ok(sampleSnapshot)),
    setTheme: vi.fn().mockImplementation(({ theme }) => Promise.resolve(ok(theme))),
    getSettings: vi.fn().mockResolvedValue(ok({ theme: 'dark', uiFontSize: 13 })),
    setUiFontSize: vi.fn().mockImplementation(({ uiFontSize }) => Promise.resolve(ok(uiFontSize))),
    openSettingsWindow: vi.fn().mockResolvedValue(ok(undefined)),
    onSettingsChanged: vi.fn((listener) => {
      settingsListener = listener;
      return () => {
        settingsListener = null;
      };
    }),
    getSnapshot: vi.fn().mockResolvedValue(ok(sampleSnapshot)),
    getCommitLogPage: vi.fn().mockResolvedValue(
      ok({
        rows: [],
        maxLanes: 1,
        hasMore: false,
        nextSkip: 1,
        cursor: null,
      }),
    ),
    getCommitDetails: vi.fn().mockResolvedValue(
      ok({
        commit: sampleSnapshot.commitGraph[0]!.commit,
        changedFiles: [
          {
            path: 'src/CommitFile.ts',
            oldPath: null,
            status: 'modified',
            staged: true,
            unstaged: false,
            insertions: 2,
            deletions: 0,
          },
        ],
      }),
    ),
    getFileDiff: vi.fn().mockImplementation(async ({ filePath }) =>
      ok({
        filePath,
        oldPath: null,
        status: 'modified',
        isBinary: false,
        hunks: [],
        additions: 4,
        deletions: 1,
      }),
    ),
    getFileHistory: vi.fn().mockImplementation(async ({ filePath }) =>
      ok({
        filePath,
        entries: [
          {
            commit: sampleSnapshot.commitGraph[0]!.commit,
            pathAtCommit: filePath,
            previousPath: null,
            status: 'modified',
          },
        ],
      }),
    ),
    getFileBlame: vi.fn().mockImplementation(async ({ filePath }) =>
      ok({
        filePath,
        commitHash: null,
        lines: [
          {
            lineNumber: 1,
            originalLineNumber: 1,
            commitHash: 'aaaa1111',
            shortHash: 'aaaa111',
            authorName: 'Alex Mercer',
            authorEmail: 'alex@gitanvil.dev',
            authoredAt: '2026-12-09T12:00:00Z',
            summary: 'feat: initial seeded commit',
            content: 'export const CommitFile = true;',
            isUncommitted: false,
          },
        ],
      }),
    ),
    commit: vi.fn(),
    checkout: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Checked out branch', snapshot: sampleSnapshot })),
    createBranch: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Created branch feat/ui', snapshot: sampleSnapshot })),
    deleteBranch: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Deleted branch', snapshot: sampleSnapshot })),
    mergeBranch: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Merged branch', snapshot: sampleSnapshot })),
    rebaseBranch: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Rebased branch', snapshot: sampleSnapshot })),
    cherryPickCommit: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Cherry-picked commit', snapshot: sampleSnapshot })),
    abortOperation: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Aborted merge', snapshot: sampleSnapshot })),
    continueOperation: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Continued merge', snapshot: sampleSnapshot })),
    skipOperation: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Skipped rebase commit', snapshot: sampleSnapshot })),
    getInteractiveRebasePlan: vi.fn().mockResolvedValue(
      ok({
        baseCommit: null,
        branchName: 'main',
        entries: [
          {
            hash: 'aaaa1111',
            shortHash: 'aaaa111',
            subject: 'feat: initial seeded commit',
            body: '',
            authorName: 'Alex Mercer',
            authoredAt: '2026-12-09T12:00:00Z',
            action: 'pick',
          },
        ],
      }),
    ),
    executeInteractiveRebase: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Completed interactive rebase', snapshot: sampleSnapshot })),
    getConflictDetails: vi.fn().mockResolvedValue(
      ok({
        filePath: 'src/App.tsx',
        kind: 'content',
        isBinary: false,
        eol: '\n',
        baseContent: 'base\n',
        oursContent: 'ours\n',
        theirsContent: 'theirs\n',
        workingContent: '<<<<<<< HEAD\nours\n=======\ntheirs\n>>>>>>> feat\n',
        oursLabel: 'HEAD',
        theirsLabel: 'feat',
        segments: [
          {
            kind: 'conflict',
            id: 0,
            oursLabel: 'HEAD',
            theirsLabel: 'feat',
            baseLines: ['base'],
            oursLines: ['ours'],
            theirsLines: ['theirs'],
          },
        ],
      }),
    ),
    resolveConflict: vi
      .fn()
      .mockResolvedValue(
        ok({ summary: 'Marked src/App.tsx as resolved', snapshot: sampleSnapshot }),
      ),
    fetch: vi.fn().mockResolvedValue(ok({ summary: 'Fetched origin', snapshot: sampleSnapshot })),
    pull: vi.fn().mockResolvedValue(ok({ summary: 'Pulled origin', snapshot: sampleSnapshot })),
    push: vi.fn().mockResolvedValue(ok({ summary: 'Pushed origin', snapshot: sampleSnapshot })),
    onRemoteProgress: vi.fn((listener) => {
      progressListener = listener;
      return () => {
        progressListener = null;
      };
    }),
    listSubmodules: vi.fn().mockResolvedValue(
      ok([
        {
          name: 'design-tokens',
          path: 'libs/design-tokens',
          url: 'https://github.com/gitanvil/design-tokens.git',
          commitHash: '1111222233334444555566667777888899990000',
          shortHash: '1111222',
          state: 'clean',
          describe: 'v1.0.0',
        },
      ]),
    ),
    initSubmodule: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Initialized submodules', snapshot: sampleSnapshot })),
    updateSubmodule: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Updated submodules', snapshot: sampleSnapshot })),
    listWorktrees: vi.fn().mockResolvedValue(
      ok([
        {
          path: 'demo://gitanvil',
          name: 'GitAnvil Demo',
          headCommitHash: 'aaaa1111',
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
        {
          path: 'demo://gitanvil-wt-release',
          name: 'gitanvil-wt-release',
          headCommitHash: 'bbbb2222',
          shortHash: 'bbbb222',
          branch: 'release/0.2',
          isBare: false,
          isDetached: false,
          isMain: false,
          isCurrent: false,
          isLocked: false,
          lockReason: null,
          isPrunable: false,
          prunableReason: null,
        },
      ]),
    ),
    addWorktree: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Added worktree', snapshot: sampleSnapshot })),
    removeWorktree: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Removed worktree', snapshot: sampleSnapshot })),
    createChangelist: vi.fn(),
    moveFileToChangelist: vi.fn(),
    setActiveChangelist: vi.fn(),
    deleteChangelist: vi.fn(),
    createShelf: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Shelved changes', snapshot: sampleSnapshot })),
    applyShelf: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Applied shelf', snapshot: sampleSnapshot })),
    dropShelf: vi
      .fn()
      .mockResolvedValue(ok({ summary: 'Dropped shelf', snapshot: sampleSnapshot })),
    applyHunk: vi.fn().mockResolvedValue(ok({ summary: 'Staged hunk', snapshot: sampleSnapshot })),
  };

  window.gitAnvil = api;
  return Object.assign(api, {
    emitProgress: (event: RemoteProgressEventDto) => {
      progressListener?.(event);
    },
    emitSettingsChanged: (settings: WorkspaceSettingsDto) => {
      settingsListener?.(settings);
    },
  });
}

describe('App Workbench', () => {
  beforeEach(() => {
    useWorkspaceStore.setState({
      openTabs: [],
      tabSessions: {},
      commandPaletteOpen: false,
      conflictModalOpen: false,
      conflictFilePath: null,
      conflictDetails: null,
      conflictLoading: false,
      rebaseModalOpen: false,
      rebasePlan: null,
      rebaseLoading: false,
      fileInspectorModalOpen: false,
      fileInspectorTab: 'history',
      fileInspectorPath: null,
      fileInspectorCommitHash: null,
      fileHistory: null,
      fileHistorySelectedHash: null,
      fileHistoryDiff: null,
      fileBlame: null,
      fileInspectorLoading: false,
      error: null,
      errorCode: null,
      activeTool: 'log',
      commitFilter: {},
    });
    installMockBridge();
  });

  it('isolates Log/Commit diffs, updates window title, switches tools, toggles theme, and opens Command Palette on Russian Ctrl+л', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getAllByText('feat: initial seeded commit').length).toBeGreaterThanOrEqual(1);
    });

    // Git Log diff pane shows the selected commit file, NOT the working-tree App.tsx
    await waitFor(() => {
      expect(screen.getAllByText('src/CommitFile.ts').length).toBeGreaterThanOrEqual(1);
    });
    expect(document.title).toBe('GitAnvil Demo [main] — GitAnvil');

    // Switch to Commit Tool Window -> DiffViewer shows working-tree file src/App.tsx
    await user.click(screen.getByRole('button', { name: 'Commit' }));
    expect(screen.getByText('Default Changelist')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('src/App.tsx')).toBeInTheDocument();
    });

    // Switch to Shelf Tool Window
    await user.click(screen.getByRole('button', { name: 'Shelf' }));
    expect(screen.getAllByText('WIP: interactive rebase').length).toBeGreaterThanOrEqual(1);

    // Toggle theme
    await user.click(screen.getByRole('button', { name: 'Toggle theme' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    // Open Command Palette using physical key code under non-Latin layout (Russian Ctrl+л)
    fireEvent.keyDown(window, { key: 'л', code: 'KeyK', ctrlKey: true });
    expect(screen.getByRole('dialog', { name: 'Command Palette' })).toBeInTheDocument();
  });

  it('creates branch via BranchDialog, handles BRANCH_NOT_MERGED force-delete flow, and aborts active merge banner', async () => {
    const user = userEvent.setup();
    const api = installMockBridge();
    const mergeActiveSnapshot: WorkspaceSnapshotDto = {
      ...sampleSnapshot,
      repository: {
        ...sampleSnapshot.repository,
        activeOperation: 'merge',
      },
      branches: [
        ...sampleSnapshot.branches,
        {
          name: 'feature/unmerged',
          fullName: 'refs/heads/feature/unmerged',
          kind: 'local',
          isHead: false,
          upstream: null,
          ahead: 1,
          behind: 0,
          lastCommitHash: 'aaaa1111',
          isFavorite: false,
        },
      ],
    };

    vi.mocked(api.getInitialState).mockResolvedValueOnce(
      ok({
        appVersion: '0.1.0',
        theme: 'dark',
        uiFontSize: 13,
        activeRepoPath: 'demo://gitanvil',
        openTabs: [{ path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true }],
        recentRepositories: [],
        snapshot: mergeActiveSnapshot,
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Merge in progress/i)).toBeInTheDocument();
    });

    // Abort in-progress merge from banner
    await user.click(screen.getByRole('button', { name: 'Abort merge' }));
    expect(api.abortOperation).toHaveBeenCalledWith({
      repoPath: 'demo://gitanvil',
      operation: 'merge',
    });

    // Re-open with feature/unmerged branch visible, test New Branch modal
    await user.click(screen.getByRole('button', { name: 'New branch' }));
    const nameInput = screen.getByLabelText('Branch name');
    await user.type(nameInput, 'feat/dialog-test');
    await user.click(screen.getByRole('button', { name: 'Create Branch' }));
    expect(api.createBranch).toHaveBeenCalledWith({
      repoPath: 'demo://gitanvil',
      name: 'feat/dialog-test',
      startPoint: undefined,
      checkout: true,
    });

    // Test safe delete returning BRANCH_NOT_MERGED -> Force Delete (-D)
    vi.mocked(api.getSnapshot).mockResolvedValueOnce(ok(mergeActiveSnapshot));
    await user.click(screen.getByRole('button', { name: 'Refresh workspace' }));
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Actions for feature/unmerged' }),
      ).toBeInTheDocument();
    });

    vi.mocked(api.deleteBranch).mockResolvedValueOnce(
      err(branchNotMergedError('feature/unmerged')),
    );
    await user.click(screen.getByRole('button', { name: 'Actions for feature/unmerged' }));
    await user.click(screen.getByRole('menuitem', { name: /Delete/i }));
    await user.click(screen.getByRole('button', { name: 'Delete Branch' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Force Delete \(-D\)/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Force Delete \(-D\)/i }));
    expect(api.deleteBranch).toHaveBeenLastCalledWith({
      repoPath: 'demo://gitanvil',
      name: 'feature/unmerged',
      force: true,
    });
  });

  it('triggers Fetch/Pull/Push from TopToolbar, shows live StatusBar progress, and offers recovery on NON_FAST_FORWARD', async () => {
    const user = userEvent.setup();
    const api = installMockBridge();

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Fetch' })).toBeInTheDocument();
    });

    act(() => {
      api.emitProgress({
        repoPath: 'demo://gitanvil',
        operation: 'fetch',
        phase: 'Receiving objects',
        percent: 55,
        finished: false,
      });
    });

    expect(screen.getByText(/fetch: Receiving objects \(55%\)/i)).toBeInTheDocument();

    act(() => {
      api.emitProgress({
        repoPath: 'demo://gitanvil',
        operation: 'fetch',
        phase: 'Finished fetch',
        percent: 100,
        finished: true,
      });
    });

    await user.click(screen.getByRole('button', { name: 'Fetch' }));
    expect(api.fetch).toHaveBeenCalledWith({ repoPath: 'demo://gitanvil', prune: true });

    vi.mocked(api.push).mockResolvedValueOnce(
      err(nonFastForwardError('Push rejected: non-fast-forward')),
    );
    await user.click(screen.getByRole('button', { name: 'Push' }));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Force Push (--force-with-lease)' }),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Force Push (--force-with-lease)' }));
    expect(api.push).toHaveBeenLastCalledWith({
      repoPath: 'demo://gitanvil',
      forceWithLease: true,
    });
  });

  it('displays Resolve Conflicts and Continue buttons in activeOperation banner and opens 3-way modal', async () => {
    const user = userEvent.setup();
    const api = installMockBridge();

    const conflictedSnapshot: WorkspaceSnapshotDto = {
      ...sampleSnapshot,
      repository: {
        ...sampleSnapshot.repository,
        activeOperation: 'merge',
      },
      changelists: [
        {
          id: 'default',
          name: 'Default Changelist',
          isDefault: true,
          isActive: true,
          comment: '',
          files: [
            {
              path: 'src/App.tsx',
              oldPath: null,
              status: 'conflicted',
              staged: false,
              unstaged: true,
              insertions: null,
              deletions: null,
            },
          ],
        },
      ],
    };

    vi.mocked(api.getInitialState).mockResolvedValueOnce(
      ok({
        appVersion: '0.2.0',
        theme: 'dark',
        uiFontSize: 13,
        activeRepoPath: 'demo://gitanvil',
        openTabs: [{ path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true }],
        recentRepositories: [],
        snapshot: conflictedSnapshot,
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Resolve Conflicts' })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Continue merge' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Resolve Conflicts' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Merge Conflict Resolver' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Accept Yours' }));
    await user.click(screen.getByRole('button', { name: /Save & Mark Resolved/i }));

    expect(api.resolveConflict).toHaveBeenCalledWith({
      repoPath: 'demo://gitanvil',
      filePath: 'src/App.tsx',
      resolutionMode: 'content',
      resolvedContent: 'ours',
    });
  });

  it('opens InteractiveRebaseModal from CommitDetailsPane and exposes Skip rebase in banner', async () => {
    const user = userEvent.setup();
    const api = installMockBridge();

    const rebaseSnapshot: WorkspaceSnapshotDto = {
      ...sampleSnapshot,
      repository: {
        ...sampleSnapshot.repository,
        activeOperation: 'rebase',
      },
    };
    vi.mocked(api.getInitialState).mockResolvedValueOnce(
      ok({
        appVersion: '0.2.0',
        theme: 'dark',
        uiFontSize: 13,
        activeRepoPath: 'demo://gitanvil',
        openTabs: [{ path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true }],
        recentRepositories: [],
        snapshot: rebaseSnapshot,
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Skip rebase' })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Skip rebase' }));
    expect(api.skipOperation).toHaveBeenCalledWith({
      repoPath: 'demo://gitanvil',
      operation: 'rebase',
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Interactive rebase from commit' }),
      ).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Interactive rebase from commit' }));
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Interactive Rebase' })).toBeInTheDocument();
    });
  });

  it('opens FileHistoryBlameModal from CommitDetailsPane and jumps to commit from Blame', async () => {
    const user = userEvent.setup();
    installMockBridge();
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'History for src/CommitFile.ts' }),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'History for src/CommitFile.ts' }));
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'File History and Annotate' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Annotate (Blame)' }));
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Jump to commit aaaa111 (line 1)' }),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Jump to commit aaaa111 (line 1)' }));
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'File History and Annotate' }),
      ).not.toBeInTheDocument();
    });
  });

  it('opens Submodules & Worktrees from ToolStripe and switches to a linked worktree', async () => {
    const user = userEvent.setup();
    const api = installMockBridge();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Submodules & Worktrees' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Submodules & Worktrees' }));

    await waitFor(() => {
      expect(screen.getByText('libs/design-tokens')).toBeInTheDocument();
      expect(screen.getByText('gitanvil-wt-release')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Switch to gitanvil-wt-release' }));
    expect(api.openRepository).toHaveBeenCalledWith({ repoPath: 'demo://gitanvil-wt-release' });
  });

  it('isolates per-tab state, guards against async tab-switch races, and supports Ctrl+Tab / Ctrl+1..9 / close', async () => {
    const user = userEvent.setup();
    const api = installMockBridge();

    const alphaSnapshot: WorkspaceSnapshotDto = {
      repository: {
        id: 'repo-alpha',
        name: 'AlphaRepo',
        path: '/repos/alpha',
        isDemo: false,
        currentBranch: 'feat/alpha',
        headCommitHash: 'bbbb2222',
        isDetachedHead: false,
        ahead: 0,
        behind: 0,
        remotes: ['origin'],
      },
      branches: [
        {
          name: 'feat/alpha',
          fullName: 'refs/heads/feat/alpha',
          kind: 'local',
          isHead: true,
          upstream: null,
          ahead: 0,
          behind: 0,
          lastCommitHash: 'bbbb2222',
          isFavorite: false,
        },
      ],
      tags: [],
      commitGraph: [
        {
          commit: {
            hash: 'bbbb2222',
            shortHash: 'bbbb222',
            parentHashes: [],
            authorName: 'Dana',
            authorEmail: 'dana@gitanvil.dev',
            authoredAt: '2026-12-09T13:00:00Z',
            subject: 'feat: alpha repository commit',
            body: '',
            refs: [{ name: 'feat/alpha', kind: 'head' }],
          },
          lane: 0,
          colorIndex: 0,
          hasIncomingEdge: false,
          activeLanes: [],
          passThroughLanes: [],
          convergedFromLanes: [],
          convergedFromSlots: [],
          edgesToParents: [],
        },
      ],
      maxGraphLanes: 1,
      changelists: [
        {
          id: 'default',
          name: 'Default Changelist',
          isDefault: true,
          isActive: true,
          comment: '',
          files: [],
        },
      ],
      shelfEntries: [],
      totalChangesCount: 0,
    };

    let resolveSlowDemoDiff!: (value: Awaited<ReturnType<GitAnvilApi['getFileDiff']>>) => void;
    const slowDemoDiffPromise = new Promise<Awaited<ReturnType<GitAnvilApi['getFileDiff']>>>(
      (resolve) => {
        resolveSlowDemoDiff = resolve;
      },
    );

    vi.mocked(api.selectDirectory).mockResolvedValueOnce(ok('/repos/alpha'));
    vi.mocked(api.openRepository).mockImplementation(async ({ repoPath }) => {
      if (repoPath === '/repos/alpha') return ok(alphaSnapshot);
      return ok(sampleSnapshot);
    });
    vi.mocked(api.getCommitDetails).mockImplementation(async ({ repoPath }) => {
      if (repoPath === '/repos/alpha') {
        return ok({
          commit: alphaSnapshot.commitGraph[0]!.commit,
          changedFiles: [
            {
              path: 'src/AlphaFile.ts',
              oldPath: null,
              status: 'added',
              staged: false,
              unstaged: false,
              insertions: 10,
              deletions: 0,
            },
          ],
        });
      }
      return ok({
        commit: sampleSnapshot.commitGraph[0]!.commit,
        changedFiles: [
          {
            path: 'src/CommitFile.ts',
            oldPath: null,
            status: 'modified',
            staged: true,
            unstaged: false,
            insertions: 2,
            deletions: 0,
          },
        ],
      });
    });
    vi.mocked(api.getFileDiff).mockImplementation(async ({ repoPath, filePath }) => {
      if (repoPath === 'demo://gitanvil' && filePath === 'src/SlowDemoFile.ts') {
        return slowDemoDiffPromise;
      }
      return ok({
        filePath,
        oldPath: null,
        status: 'modified',
        isBinary: false,
        hunks: [
          {
            header: '@@ -1,1 +1,2 @@',
            oldStart: 1,
            oldLines: 1,
            newStart: 1,
            newLines: 2,
            lines: [
              { kind: 'context', oldLineNumber: 1, newLineNumber: 1, content: `// ${repoPath}` },
              { kind: 'add', oldLineNumber: null, newLineNumber: 2, content: `// ${filePath}` },
            ],
            sideBySideRows: [],
          },
        ],
        additions: 1,
        deletions: 0,
      });
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /GitAnvil Demo/i })).toBeInTheDocument();
      expect(screen.getAllByText('feat: initial seeded commit').length).toBeGreaterThanOrEqual(1);
    });

    // Switch Demo tab to Commit tool window
    await user.click(screen.getByRole('button', { name: 'Commit' }));
    expect(screen.getByText('Default Changelist')).toBeInTheDocument();

    // Open AlphaRepo via + tab button -> opens second tab in Git Log mode
    await user.click(screen.getByRole('button', { name: 'Open repository in new tab' }));
    await user.click(screen.getByRole('menuitem', { name: /Open Local Folder/i }));

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /AlphaRepo/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(screen.getAllByText('feat: alpha repository commit').length).toBeGreaterThanOrEqual(1);
    });

    // Ctrl+1 switches back to Demo tab and restores its Commit tool window
    fireEvent.keyDown(window, { code: 'Digit1', ctrlKey: true });
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /GitAnvil Demo/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(screen.getByText('Default Changelist')).toBeInTheDocument();
    });

    // Trigger an in-flight diff request on Demo tab, then switch via Ctrl+Tab to AlphaRepo before it resolves
    const slowDiffPromise = useWorkspaceStore
      .getState()
      .openCommitFileDiff('src/SlowDemoFile.ts', 'aaaa1111');

    fireEvent.keyDown(window, { code: 'Tab', ctrlKey: true });
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /AlphaRepo/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(screen.getAllByText('src/AlphaFile.ts').length).toBeGreaterThanOrEqual(1);
    });

    // Ctrl+Shift+Tab cycles back to Demo, then Ctrl+Tab returns to AlphaRepo
    fireEvent.keyDown(window, { code: 'Tab', ctrlKey: true, shiftKey: true });
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /GitAnvil Demo/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });
    fireEvent.keyDown(window, { code: 'Tab', ctrlKey: true });
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /AlphaRepo/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    // Resolve Demo's slow request while AlphaRepo is active -> must NOT overwrite AlphaRepo's logDiff
    await act(async () => {
      resolveSlowDemoDiff(
        ok({
          filePath: 'src/SlowDemoFile.ts',
          oldPath: null,
          status: 'modified',
          isBinary: false,
          hunks: [],
          additions: 1,
          deletions: 0,
        }),
      );
      await slowDiffPromise;
    });

    expect(useWorkspaceStore.getState().activeRepoPath).toBe('/repos/alpha');
    expect(useWorkspaceStore.getState().logDiffFile).toBe('src/AlphaFile.ts');
    expect(useWorkspaceStore.getState().tabSessions['demo://gitanvil']?.logDiffFile).toBe(
      'src/SlowDemoFile.ts',
    );

    // Close AlphaRepo tab -> switches back to Demo tab
    vi.mocked(api.closeTab).mockResolvedValueOnce(
      ok({
        openTabs: [{ path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true }],
        activeRepoPath: 'demo://gitanvil',
        snapshot: null,
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Close tab AlphaRepo' }));
    await waitFor(() => {
      expect(screen.queryByRole('tab', { name: /AlphaRepo/i })).not.toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /GitAnvil Demo/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });
  });

  it('appends paginated commits in GitLogView and discards stale pages on filter changes', async () => {
    const user = userEvent.setup();
    const api = installMockBridge();

    const pagedSnapshot: WorkspaceSnapshotDto = {
      ...sampleSnapshot,
      hasMoreCommits: true,
      nextCommitSkip: 1,
      dagCursor: {
        lanes: [{ expectedHash: '00009999', colorIndex: 0 }],
        nextColor: 1,
        maxLanes: 1,
      },
    };

    vi.mocked(api.getInitialState).mockResolvedValueOnce(
      ok({
        appVersion: '0.3.0',
        theme: 'dark',
        uiFontSize: 13,
        activeRepoPath: 'demo://gitanvil',
        openTabs: [{ path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true }],
        recentRepositories: [],
        snapshot: pagedSnapshot,
      }),
    );

    let resolvePage2!: (value: Awaited<ReturnType<GitAnvilApi['getCommitLogPage']>>) => void;
    const page2Promise = new Promise<Awaited<ReturnType<GitAnvilApi['getCommitLogPage']>>>(
      (resolve) => {
        resolvePage2 = resolve;
      },
    );
    let resolveStalePage!: (value: Awaited<ReturnType<GitAnvilApi['getCommitLogPage']>>) => void;
    const stalePagePromise = new Promise<Awaited<ReturnType<GitAnvilApi['getCommitLogPage']>>>(
      (resolve) => {
        resolveStalePage = resolve;
      },
    );
    vi.mocked(api.getCommitLogPage)
      .mockImplementationOnce(() => page2Promise)
      .mockImplementationOnce(() => stalePagePromise);

    render(<App />);

    await waitFor(() => {
      expect(api.getCommitLogPage).toHaveBeenCalledWith({
        repoPath: 'demo://gitanvil',
        filter: { skip: 1, limit: 500 },
        cursor: pagedSnapshot.dagCursor,
      });
    });

    await act(async () => {
      resolvePage2(
        ok({
          rows: [
            {
              commit: {
                hash: '00009999',
                shortHash: '0000999',
                parentHashes: [],
                authorName: 'Alex Mercer',
                authorEmail: 'alex@gitanvil.dev',
                authoredAt: '2026-12-08T10:00:00Z',
                subject: 'chore: older paged commit',
                body: '',
                refs: [],
              },
              lane: 0,
              colorIndex: 0,
              hasIncomingEdge: true,
              activeLanes: [],
              passThroughLanes: [],
              convergedFromLanes: [],
              convergedFromSlots: [],
              edgesToParents: [],
            },
          ],
          maxLanes: 1,
          hasMore: true,
          nextSkip: 2,
          cursor: null,
        }),
      );
      await page2Promise;
    });

    await waitFor(() => {
      expect(screen.getByText('chore: older paged commit')).toBeInTheDocument();
      expect(screen.getByText('2+ commits')).toBeInTheDocument();
      expect(api.getCommitLogPage).toHaveBeenCalledTimes(2);
    });

    // Change commit filter while page 3 (stalePagePromise) is in flight -> stale response must be ignored
    await user.type(screen.getByLabelText('Search commits'), 'seeded');

    await waitFor(() => {
      expect(api.getSnapshot).toHaveBeenCalledWith({
        repoPath: 'demo://gitanvil',
        filter: { query: 'seeded' },
      });
    });

    await act(async () => {
      resolveStalePage(
        ok({
          rows: [
            {
              commit: {
                hash: 'deadbeef',
                shortHash: 'deadbee',
                parentHashes: [],
                authorName: 'Stale',
                authorEmail: 'stale@gitanvil.dev',
                authoredAt: '2026-12-01T10:00:00Z',
                subject: 'stale commit should not appear',
                body: '',
                refs: [],
              },
              lane: 0,
              colorIndex: 0,
              hasIncomingEdge: true,
              activeLanes: [],
              passThroughLanes: [],
              convergedFromLanes: [],
              convergedFromSlots: [],
              edgesToParents: [],
            },
          ],
          maxLanes: 1,
          hasMore: false,
          nextSkip: 3,
          cursor: null,
        }),
      );
      await stalePagePromise;
    });

    expect(screen.queryByText('stale commit should not appear')).not.toBeInTheDocument();
  });

  it('opens Settings window from TopToolbar and Ctrl+, scales UI font via Ctrl+wheel and Ctrl+0, and shrinks BranchesPane to 50px', async () => {
    const user = userEvent.setup();
    const api = installMockBridge();

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(api.openSettingsWindow).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: ',', code: 'Comma', ctrlKey: true });
    expect(api.openSettingsWindow).toHaveBeenCalledTimes(2);

    // Wheel without Ctrl does not alter font size
    const plainWheel = new WheelEvent('wheel', { deltaY: -100, ctrlKey: false, cancelable: true });
    act(() => {
      window.dispatchEvent(plainWheel);
    });
    expect(plainWheel.defaultPrevented).toBe(false);
    expect(api.setUiFontSize).not.toHaveBeenCalled();

    // Ctrl + wheel up increases font size 13 -> 14
    const ctrlWheelUp = new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, cancelable: true });
    await act(async () => {
      window.dispatchEvent(ctrlWheelUp);
    });
    expect(ctrlWheelUp.defaultPrevented).toBe(true);
    expect(api.setUiFontSize).toHaveBeenLastCalledWith({ uiFontSize: 14 });
    expect(document.documentElement.style.getPropertyValue('--ui-font-size')).toBe('14px');

    // Ctrl + wheel down decreases font size 14 -> 13
    const ctrlWheelDown = new WheelEvent('wheel', { deltaY: 100, ctrlKey: true, cancelable: true });
    await act(async () => {
      window.dispatchEvent(ctrlWheelDown);
    });
    expect(ctrlWheelDown.defaultPrevented).toBe(true);
    expect(api.setUiFontSize).toHaveBeenLastCalledWith({ uiFontSize: 13 });
    expect(document.documentElement.style.getPropertyValue('--ui-font-size')).toBe('13px');

    // External settings change from Settings window updates theme and font size live
    act(() => {
      api.emitSettingsChanged({ theme: 'light', uiFontSize: 18 });
    });
    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(document.documentElement.style.getPropertyValue('--ui-font-size')).toBe('18px');
      expect(useWorkspaceStore.getState().uiFontSize).toBe(18);
    });

    // Ctrl+0 resets font size back to 13px
    await act(async () => {
      fireEvent.keyDown(window, { key: '0', code: 'Digit0', ctrlKey: true });
    });
    expect(api.setUiFontSize).toHaveBeenLastCalledWith({ uiFontSize: 13 });
    expect(document.documentElement.style.getPropertyValue('--ui-font-size')).toBe('13px');

    // Branches sidebar can be shrunk down to 50px (below legacy 170px limit)
    const branchesAside = screen.getByLabelText('Branches Tree');
    const branchesHandle = screen.getByRole('separator', { name: 'Resize branches sidebar' });
    branchesHandle.focus();
    for (let i = 0; i < 15; i++) {
      fireEvent.keyDown(branchesHandle, { key: 'ArrowLeft' });
    }
    expect(branchesAside.style.width).toBe('50px');
  });
});
