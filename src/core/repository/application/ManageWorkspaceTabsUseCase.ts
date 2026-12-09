import type { AppError } from '@shared/kernel/errors';
import { isErr, ok, type Result } from '@shared/kernel/result';
import type { WorkspaceTabRecord } from '../domain/entities/WorkspaceTab';
import type {
  RecentRepositoryRecord,
  WorkspaceStorePort,
} from '../domain/ports/WorkspaceStorePort';
import { WorkspaceTabManager } from '../domain/services/WorkspaceTabManager';
import { RepoPath } from '../domain/value-objects/RepoPath';
import type { GetWorkspaceSnapshotUseCase, WorkspaceSnapshot } from './GetWorkspaceSnapshotUseCase';

export interface TabMutationOutput {
  readonly openTabs: readonly WorkspaceTabRecord[];
  readonly activeRepoPath: string;
  readonly snapshot: WorkspaceSnapshot | null;
}

/**
 * Application use case orchestrating multi-tab repository opening, activation, and closing.
 */
export class ManageWorkspaceTabsUseCase {
  constructor(
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
    private readonly workspaceStore: WorkspaceStorePort,
  ) {}

  async openTab(rawRepoPath: string): Promise<Result<WorkspaceSnapshot, AppError>> {
    const snapshotRes = await this.getWorkspaceSnapshot.execute(rawRepoPath);
    if (isErr(snapshotRes)) {
      return snapshotRes;
    }

    const repo = snapshotRes.value.repository;
    const record: RecentRepositoryRecord = {
      name: repo.name,
      path: repo.path,
      isDemo: repo.isDemo,
      lastOpenedAt: new Date().toISOString(),
    };
    await this.workspaceStore.addRecentRepository(record);
    return snapshotRes;
  }

  async activateTab(
    rawRepoPath: string,
    options?: { readonly loadSnapshot?: boolean },
  ): Promise<Result<TabMutationOutput, AppError>> {
    const repoPathResult = RepoPath.create(rawRepoPath);
    if (isErr(repoPathResult)) {
      return repoPathResult;
    }

    const loadSnapshot = options?.loadSnapshot ?? true;
    const state = await this.workspaceStore.loadState();

    let snapshot: WorkspaceSnapshot | null = null;
    if (loadSnapshot) {
      const snapshotRes = await this.getWorkspaceSnapshot.execute(repoPathResult.value.value);
      if (isErr(snapshotRes)) {
        return snapshotRes;
      }
      snapshot = snapshotRes.value;
    }

    const tabRecord: WorkspaceTabRecord = snapshot
      ? {
          path: snapshot.repository.path,
          name: snapshot.repository.name,
          isDemo: snapshot.repository.isDemo,
        }
      : {
          path: repoPathResult.value.value,
          name:
            state.openTabs.find((t) => t.path === repoPathResult.value.value)?.name ??
            repoPathResult.value.basename,
          isDemo: repoPathResult.value.isDemo,
        };

    const nextTabs = WorkspaceTabManager.openTab(state.openTabs, tabRecord);
    const saved = await this.workspaceStore.saveTabs(nextTabs.openTabs, nextTabs.activeRepoPath);

    return ok({
      openTabs: saved.openTabs,
      activeRepoPath: saved.activeRepoPath,
      snapshot,
    });
  }

  async closeTab(rawRepoPath: string): Promise<Result<TabMutationOutput, AppError>> {
    const state = await this.workspaceStore.loadState();
    const closeRes = WorkspaceTabManager.closeTab(
      state.openTabs,
      state.activeRepoPath,
      rawRepoPath,
    );
    if (isErr(closeRes)) {
      return closeRes;
    }

    const { openTabs, activeRepoPath, activeChanged } = closeRes.value;
    const saved = await this.workspaceStore.saveTabs(openTabs, activeRepoPath);

    if (!activeChanged) {
      return ok({
        openTabs: saved.openTabs,
        activeRepoPath: saved.activeRepoPath,
        snapshot: null,
      });
    }

    const snapshotRes = await this.getWorkspaceSnapshot.execute(saved.activeRepoPath);
    if (isErr(snapshotRes)) {
      return ok({
        openTabs: saved.openTabs,
        activeRepoPath: saved.activeRepoPath,
        snapshot: null,
      });
    }

    return ok({
      openTabs: saved.openTabs,
      activeRepoPath: saved.activeRepoPath,
      snapshot: snapshotRes.value,
    });
  }
}
