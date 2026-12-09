import type { PersistedChangelistState } from '@core/changes/domain/aggregates/ChangelistManager';
import type { WorkspaceTabRecord } from '../entities/WorkspaceTab';

export type WorkspaceTheme = 'dark' | 'light';

export interface RecentRepositoryRecord {
  readonly name: string;
  readonly path: string;
  readonly isDemo: boolean;
  readonly lastOpenedAt: string;
}

export interface PersistedWorkspaceState {
  readonly theme: WorkspaceTheme;
  readonly activeRepoPath: string;
  readonly openTabs: readonly WorkspaceTabRecord[];
  readonly recentRepositories: readonly RecentRepositoryRecord[];
  readonly changelistsByRepo: Readonly<Record<string, PersistedChangelistState>>;
}

/**
 * Hexagonal port for persisting workspace metadata, open tabs, theme, and Changelist assignments.
 */
export interface WorkspaceStorePort {
  loadState(): Promise<PersistedWorkspaceState>;
  addRecentRepository(record: RecentRepositoryRecord): Promise<PersistedWorkspaceState>;
  saveTabs(
    openTabs: readonly WorkspaceTabRecord[],
    activeRepoPath: string,
  ): Promise<PersistedWorkspaceState>;
  setTheme(theme: WorkspaceTheme): Promise<WorkspaceTheme>;
  getChangelistState(repoPath: string): Promise<PersistedChangelistState | null>;
  saveChangelistState(repoPath: string, state: PersistedChangelistState): Promise<void>;
}
