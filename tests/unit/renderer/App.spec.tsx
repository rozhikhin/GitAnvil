// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@renderer/App';
import type { GitAnvilApi } from '@shared/ipc/api';
import type { InitialWorkspaceStateDto, WorkspaceSnapshotDto } from '@shared/ipc/schemas';
import { ok } from '@shared/kernel/result';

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

function installMockBridge(): GitAnvilApi {
  const initial: InitialWorkspaceStateDto = {
    appVersion: '0.1.0',
    theme: 'dark',
    activeRepoPath: 'demo://gitanvil',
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
    selectDirectory: vi.fn().mockResolvedValue(ok(null)),
    switchToDemo: vi.fn().mockResolvedValue(ok(sampleSnapshot)),
    setTheme: vi.fn().mockImplementation(({ theme }) => Promise.resolve(ok(theme))),
    getSnapshot: vi.fn().mockResolvedValue(ok(sampleSnapshot)),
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
    commit: vi.fn(),
    createChangelist: vi.fn(),
    moveFileToChangelist: vi.fn(),
    setActiveChangelist: vi.fn(),
    deleteChangelist: vi.fn(),
  };

  window.gitAnvil = api;
  return api;
}

describe('App Workbench', () => {
  beforeEach(() => {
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
});
