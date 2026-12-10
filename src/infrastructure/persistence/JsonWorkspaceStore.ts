import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { PersistedChangelistState } from '@core/changes/domain/aggregates/ChangelistManager';
import type { WorkspaceTabRecord } from '@core/repository/domain/entities/WorkspaceTab';
import type {
  PersistedWorkspaceState,
  RecentRepositoryRecord,
  WorkspaceStorePort,
  WorkspaceTheme,
} from '@core/repository/domain/ports/WorkspaceStorePort';
import { WorkspaceTabManager } from '@core/repository/domain/services/WorkspaceTabManager';
import {
  DEMO_REPO_NAME,
  DEMO_REPO_PATH,
  RepoPath,
} from '@core/repository/domain/value-objects/RepoPath';
import { DEFAULT_UI_FONT_SIZE, clampUiFontSize } from '@shared/ipc/schemas';
import { isErr } from '@shared/kernel/result';

const DEFAULT_DEMO_TAB: WorkspaceTabRecord = {
  name: DEMO_REPO_NAME,
  path: DEMO_REPO_PATH,
  isDemo: true,
};

const DEFAULT_STATE: PersistedWorkspaceState = {
  theme: 'dark',
  uiFontSize: DEFAULT_UI_FONT_SIZE,
  activeRepoPath: DEMO_REPO_PATH,
  openTabs: [DEFAULT_DEMO_TAB],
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

function sanitizeOpenTabs(
  rawTabs: unknown,
  activeRepoPath: string,
  recentRepositories: readonly RecentRepositoryRecord[],
): { openTabs: readonly WorkspaceTabRecord[]; activeRepoPath: string } {
  const recentMatch = recentRepositories.find((r) => r.path === activeRepoPath);
  const parsedActive = RepoPath.create(activeRepoPath);
  const fallbackTab: WorkspaceTabRecord = recentMatch
    ? { path: recentMatch.path, name: recentMatch.name, isDemo: recentMatch.isDemo }
    : !isErr(parsedActive)
      ? {
          path: parsedActive.value.value,
          name: parsedActive.value.basename,
          isDemo: parsedActive.value.isDemo,
        }
      : DEFAULT_DEMO_TAB;

  if (!Array.isArray(rawTabs)) {
    return WorkspaceTabManager.reconcile([fallbackTab], fallbackTab.path, fallbackTab);
  }

  const candidateTabs: WorkspaceTabRecord[] = [];
  for (const item of rawTabs) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<WorkspaceTabRecord>;
    if (typeof candidate.path !== 'string' || candidate.path.trim().length === 0) continue;
    const parsedPath = RepoPath.create(candidate.path);
    if (isErr(parsedPath)) continue;
    candidateTabs.push({
      path: parsedPath.value.value,
      name:
        typeof candidate.name === 'string' && candidate.name.trim().length > 0
          ? candidate.name.trim()
          : parsedPath.value.basename,
      isDemo: typeof candidate.isDemo === 'boolean' ? candidate.isDemo : parsedPath.value.isDemo,
    });
  }

  return WorkspaceTabManager.reconcile(candidateTabs, activeRepoPath, fallbackTab);
}

export class JsonWorkspaceStore implements WorkspaceStorePort {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async loadState(): Promise<PersistedWorkspaceState> {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedWorkspaceState>;
      const rawActivePath =
        typeof parsed.activeRepoPath === 'string' && parsed.activeRepoPath.trim().length > 0
          ? parsed.activeRepoPath
          : DEMO_REPO_PATH;
      const recentRepositories = Array.isArray(parsed.recentRepositories)
        ? parsed.recentRepositories
        : DEFAULT_STATE.recentRepositories;
      const reconciledTabs = sanitizeOpenTabs(parsed.openTabs, rawActivePath, recentRepositories);

      return {
        theme: parsed.theme === 'light' ? 'light' : 'dark',
        uiFontSize:
          typeof parsed.uiFontSize === 'number'
            ? clampUiFontSize(parsed.uiFontSize)
            : DEFAULT_UI_FONT_SIZE,
        activeRepoPath: reconciledTabs.activeRepoPath,
        openTabs: reconciledTabs.openTabs,
        recentRepositories,
        changelistsByRepo:
          parsed.changelistsByRepo && typeof parsed.changelistsByRepo === 'object'
            ? parsed.changelistsByRepo
            : {},
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  addRecentRepository(record: RecentRepositoryRecord): Promise<PersistedWorkspaceState> {
    return this.enqueueWrite(async () => {
      const state = await this.loadState();
      const filtered = state.recentRepositories.filter((r) => r.path !== record.path);
      const tabResult = WorkspaceTabManager.openTab(state.openTabs, {
        path: record.path,
        name: record.name,
        isDemo: record.isDemo,
      });
      const nextState: PersistedWorkspaceState = {
        ...state,
        activeRepoPath: tabResult.activeRepoPath,
        openTabs: tabResult.openTabs,
        recentRepositories: [record, ...filtered].slice(0, 12),
      };
      await this.saveState(nextState);
      return nextState;
    });
  }

  saveTabs(
    openTabs: readonly WorkspaceTabRecord[],
    activeRepoPath: string,
  ): Promise<PersistedWorkspaceState> {
    return this.enqueueWrite(async () => {
      const state = await this.loadState();
      const reconciled = WorkspaceTabManager.reconcile(openTabs, activeRepoPath);
      const nextState: PersistedWorkspaceState = {
        ...state,
        openTabs: reconciled.openTabs,
        activeRepoPath: reconciled.activeRepoPath,
      };
      await this.saveState(nextState);
      return nextState;
    });
  }

  setTheme(theme: WorkspaceTheme): Promise<WorkspaceTheme> {
    return this.enqueueWrite(async () => {
      const state = await this.loadState();
      await this.saveState({ ...state, theme });
      return theme;
    });
  }

  setUiFontSize(fontSize: number): Promise<number> {
    return this.enqueueWrite(async () => {
      const clamped = clampUiFontSize(fontSize);
      const state = await this.loadState();
      await this.saveState({ ...state, uiFontSize: clamped });
      return clamped;
    });
  }

  async getChangelistState(repoPath: string): Promise<PersistedChangelistState | null> {
    const state = await this.loadState();
    return state.changelistsByRepo[repoPath] ?? null;
  }

  saveChangelistState(repoPath: string, changelistState: PersistedChangelistState): Promise<void> {
    return this.enqueueWrite(async () => {
      const state = await this.loadState();
      await this.saveState({
        ...state,
        changelistsByRepo: {
          ...state.changelistsByRepo,
          [repoPath]: changelistState,
        },
      });
    });
  }

  private enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(task, task);
    this.writeQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async saveState(state: PersistedWorkspaceState): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, JSON.stringify(state, null, 2), 'utf8');
  }
}
