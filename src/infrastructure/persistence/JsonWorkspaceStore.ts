import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { PersistedChangelistState } from '@core/changes/domain/aggregates/ChangelistManager';
import type {
  PersistedWorkspaceState,
  RecentRepositoryRecord,
  WorkspaceStorePort,
  WorkspaceTheme,
} from '@core/repository/domain/ports/WorkspaceStorePort';
import { DEMO_REPO_NAME, DEMO_REPO_PATH } from '@core/repository/domain/value-objects/RepoPath';

const DEFAULT_STATE: PersistedWorkspaceState = {
  theme: 'dark',
  activeRepoPath: DEMO_REPO_PATH,
  recentRepositories: [
    {
      name: DEMO_REPO_NAME,
      path: DEMO_REPO_PATH,
      isDemo: true,
      lastOpenedAt: '2026-12-09T12:00:00Z',
    },
  ],
  changelistsByRepo: {
    [DEMO_REPO_PATH]: {
      activeChangelistId: 'default',
      changelists: [
        {
          id: 'default',
          name: 'Default Changelist',
          comment: '',
          filePaths: [
            'src/renderer/features/diff/DiffViewer.tsx',
            'src/renderer/components/CommandPalette.tsx',
            'openspec/changes/002-interactive-rebase/proposal.md',
          ],
        },
        {
          id: 'refactor-dag-renderer',
          name: 'Refactor DAG Renderer',
          comment: 'Keep mainline vertical while merging secondary lanes',
          filePaths: [
            'src/renderer/features/log/CommitGraphSvg.tsx',
            'src/core/history/domain/services/DagLayoutService.ts',
          ],
        },
      ],
    },
  },
};

export class JsonWorkspaceStore implements WorkspaceStorePort {
  constructor(private readonly filePath: string) {}

  async loadState(): Promise<PersistedWorkspaceState> {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedWorkspaceState>;
      return {
        theme: parsed.theme === 'light' ? 'light' : 'dark',
        activeRepoPath:
          typeof parsed.activeRepoPath === 'string' && parsed.activeRepoPath.trim().length > 0
            ? parsed.activeRepoPath
            : DEMO_REPO_PATH,
        recentRepositories: Array.isArray(parsed.recentRepositories)
          ? parsed.recentRepositories
          : DEFAULT_STATE.recentRepositories,
        changelistsByRepo:
          parsed.changelistsByRepo && typeof parsed.changelistsByRepo === 'object'
            ? parsed.changelistsByRepo
            : {},
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  async addRecentRepository(record: RecentRepositoryRecord): Promise<PersistedWorkspaceState> {
    const state = await this.loadState();
    const filtered = state.recentRepositories.filter((r) => r.path !== record.path);
    const nextState: PersistedWorkspaceState = {
      ...state,
      activeRepoPath: record.path,
      recentRepositories: [record, ...filtered].slice(0, 12),
    };
    await this.saveState(nextState);
    return nextState;
  }

  async setTheme(theme: WorkspaceTheme): Promise<WorkspaceTheme> {
    const state = await this.loadState();
    await this.saveState({ ...state, theme });
    return theme;
  }

  async getChangelistState(repoPath: string): Promise<PersistedChangelistState | null> {
    const state = await this.loadState();
    return state.changelistsByRepo[repoPath] ?? null;
  }

  async saveChangelistState(
    repoPath: string,
    changelistState: PersistedChangelistState,
  ): Promise<void> {
    const state = await this.loadState();
    await this.saveState({
      ...state,
      changelistsByRepo: {
        ...state.changelistsByRepo,
        [repoPath]: changelistState,
      },
    });
  }

  private async saveState(state: PersistedWorkspaceState): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, JSON.stringify(state, null, 2), 'utf8');
  }
}
