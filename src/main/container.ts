import type { Branch } from '@core/branches/domain/entities/Branch';
import type { InteractiveRebasePlan } from '@core/branches/domain/entities/InteractiveRebase';
import type { ShelfEntry } from '@core/branches/domain/entities/ShelfEntry';
import type { Tag } from '@core/branches/domain/entities/Tag';
import type { BranchOperationOutput } from '@core/branches/application/BranchOperationOutput';
import {
  CheckoutUseCase,
  type CheckoutUseCaseInput,
} from '@core/branches/application/CheckoutUseCase';
import {
  CreateBranchUseCase,
  type CreateBranchUseCaseInput,
} from '@core/branches/application/CreateBranchUseCase';
import {
  DeleteBranchUseCase,
  type DeleteBranchUseCaseInput,
} from '@core/branches/application/DeleteBranchUseCase';
import {
  IntegrateBranchUseCase,
  type AbortOperationUseCaseInput,
  type CherryPickUseCaseInput,
  type ContinueOperationUseCaseInput,
  type MergeBranchUseCaseInput,
  type RebaseBranchUseCaseInput,
  type SkipOperationUseCaseInput,
} from '@core/branches/application/IntegrateBranchUseCase';
import {
  InteractiveRebaseUseCase,
  type ExecuteInteractiveRebaseUseCaseInput,
  type GetInteractiveRebasePlanInput,
} from '@core/branches/application/InteractiveRebaseUseCase';
import {
  ManageShelfUseCase,
  type ApplyShelfUseCaseInput,
  type CreateShelfUseCaseInput,
  type DropShelfUseCaseInput,
} from '@core/branches/application/ManageShelfUseCase';
import {
  RemoteSyncUseCase,
  type FetchUseCaseInput,
  type PullUseCaseInput,
  type PushUseCaseInput,
} from '@core/branches/application/RemoteSyncUseCase';
import {
  ApplyHunkActionUseCase,
  type ApplyHunkActionInput,
} from '@core/changes/application/ApplyHunkActionUseCase';
import type { Changelist } from '@core/changes/domain/aggregates/ChangelistManager';
import {
  CreateCommitUseCase,
  type CreateCommitInput,
  type CreateCommitOutput,
} from '@core/changes/application/CreateCommitUseCase';
import {
  GetFileDiffUseCase,
  type GetFileDiffInput,
} from '@core/changes/application/GetFileDiffUseCase';
import {
  GetConflictDetailsUseCase,
  type GetConflictDetailsInput,
} from '@core/changes/application/GetConflictDetailsUseCase';
import {
  ResolveConflictUseCase,
  type ResolveConflictUseCaseInput,
} from '@core/changes/application/ResolveConflictUseCase';
import { ManageChangelistUseCase } from '@core/changes/application/ManageChangelistUseCase';
import type { ConflictFileDetails } from '@core/changes/domain/entities/ConflictFile';
import type { FileChange } from '@core/changes/domain/entities/FileChange';
import type { FileDiff } from '@core/changes/domain/entities/FileDiff';
import type { Commit, CommitDetails, CommitFilter } from '@core/history/domain/entities/Commit';
import type { DagLayoutCursor } from '@core/history/domain/services/DagLayoutService';
import type { FileBlameResult } from '@core/history/domain/entities/FileBlame';
import type { FileHistoryResult } from '@core/history/domain/entities/FileHistory';
import {
  GetCommitLogUseCase,
  type CommitLogPageOutput,
} from '@core/history/application/GetCommitLogUseCase';
import {
  GetFileBlameUseCase,
  type GetFileBlameInput,
} from '@core/history/application/GetFileBlameUseCase';
import {
  GetFileHistoryUseCase,
  type GetFileHistoryInput,
} from '@core/history/application/GetFileHistoryUseCase';
import {
  GetWorkspaceSnapshotUseCase,
  type WorkspaceSnapshot,
} from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import { ManageWorkspaceTabsUseCase } from '@core/repository/application/ManageWorkspaceTabsUseCase';
import {
  ManageSubmodulesUseCase,
  type InitSubmoduleUseCaseInput,
  type UpdateSubmoduleUseCaseInput,
} from '@core/repository/application/ManageSubmodulesUseCase';
import {
  ManageWorktreesUseCase,
  type AddWorktreeUseCaseInput,
  type RemoveWorktreeUseCaseInput,
} from '@core/repository/application/ManageWorktreesUseCase';
import type {
  ActiveGitOperation,
  RepositoryInfo,
} from '@core/repository/domain/entities/RepositoryInfo';
import type { SubmoduleInfo } from '@core/repository/domain/entities/SubmoduleInfo';
import type { WorkspaceTabRecord } from '@core/repository/domain/entities/WorkspaceTab';
import type { WorktreeInfo } from '@core/repository/domain/entities/WorktreeInfo';
import type {
  AddWorktreeInput,
  ApplyPatchInput,
  ApplyShelfInput,
  BranchOperationOutcome,
  CheckoutInput,
  CherryPickInput,
  CommitChangesInput,
  CreateBranchInput,
  CreateShelfInput,
  DeleteBranchInput,
  DropShelfInput,
  ExecuteInteractiveRebaseInput,
  FetchInput,
  GetFileDiffOptions,
  GitRepositoryPort,
  InitSubmoduleInput,
  MergeBranchInput,
  PullInput,
  PushInput,
  RebaseBranchInput,
  RemoteProgressCallback,
  RemoveWorktreeInput,
  ResolveConflictInput,
  UpdateSubmoduleInput,
} from '@core/repository/domain/ports/GitRepositoryPort';
import type { WorkspaceTheme } from '@core/repository/domain/ports/WorkspaceStorePort';
import { WorkspaceTabManager } from '@core/repository/domain/services/WorkspaceTabManager';
import { DEMO_REPO_NAME, DEMO_REPO_PATH } from '@core/repository/domain/value-objects/RepoPath';
import { DemoRepositoryAdapter } from '@infra/fixtures/DemoRepositoryAdapter';
import { GitCliAdapter } from '@infra/git/GitCliAdapter';
import { JsonWorkspaceStore } from '@infra/persistence/JsonWorkspaceStore';
import type {
  InitialWorkspaceStateDto,
  TabMutationResultDto,
  WorkspaceSettingsDto,
  WorkspaceTabDto,
} from '@shared/ipc/schemas';
import type { AppError } from '@shared/kernel/errors';
import { isErr, ok, type Result } from '@shared/kernel/result';

class RoutingGitRepositoryAdapter implements GitRepositoryPort {
  constructor(
    private readonly demoAdapter: DemoRepositoryAdapter,
    private readonly cliAdapter: GitCliAdapter,
  ) {}

  private resolve(repoPath: string): GitRepositoryPort {
    return repoPath.startsWith('demo://') ? this.demoAdapter : this.cliAdapter;
  }

  isValidRepository(repoPath: string): Promise<Result<boolean, AppError>> {
    return this.resolve(repoPath).isValidRepository(repoPath);
  }

  getRepositoryInfo(repoPath: string): Promise<Result<RepositoryInfo, AppError>> {
    return this.resolve(repoPath).getRepositoryInfo(repoPath);
  }

  getBranches(repoPath: string): Promise<Result<Branch[], AppError>> {
    return this.resolve(repoPath).getBranches(repoPath);
  }

  getTags(repoPath: string): Promise<Result<Tag[], AppError>> {
    return this.resolve(repoPath).getTags(repoPath);
  }

  getCommitLog(repoPath: string, filter?: CommitFilter): Promise<Result<Commit[], AppError>> {
    return this.resolve(repoPath).getCommitLog(repoPath, filter);
  }

  getCommitDetails(repoPath: string, commitHash: string): Promise<Result<CommitDetails, AppError>> {
    return this.resolve(repoPath).getCommitDetails(repoPath, commitHash);
  }

  getWorkingTreeChanges(repoPath: string): Promise<Result<FileChange[], AppError>> {
    return this.resolve(repoPath).getWorkingTreeChanges(repoPath);
  }

  getFileDiff(
    repoPath: string,
    filePath: string,
    options?: GetFileDiffOptions,
  ): Promise<Result<FileDiff, AppError>> {
    return this.resolve(repoPath).getFileDiff(repoPath, filePath, options);
  }

  getFileHistory(
    repoPath: string,
    filePath: string,
    limit?: number,
  ): Promise<Result<FileHistoryResult, AppError>> {
    return this.resolve(repoPath).getFileHistory(repoPath, filePath, limit);
  }

  getFileBlame(
    repoPath: string,
    filePath: string,
    commitHash?: string,
  ): Promise<Result<FileBlameResult, AppError>> {
    return this.resolve(repoPath).getFileBlame(repoPath, filePath, commitHash);
  }

  getShelfEntries(repoPath: string): Promise<Result<ShelfEntry[], AppError>> {
    return this.resolve(repoPath).getShelfEntries(repoPath);
  }

  commitChanges(repoPath: string, input: CommitChangesInput): Promise<Result<string, AppError>> {
    return this.resolve(repoPath).commitChanges(repoPath, input);
  }

  checkout(
    repoPath: string,
    input: CheckoutInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).checkout(repoPath, input);
  }

  createBranch(
    repoPath: string,
    input: CreateBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).createBranch(repoPath, input);
  }

  deleteBranch(
    repoPath: string,
    input: DeleteBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).deleteBranch(repoPath, input);
  }

  mergeBranch(
    repoPath: string,
    input: MergeBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).mergeBranch(repoPath, input);
  }

  rebaseBranch(
    repoPath: string,
    input: RebaseBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).rebaseBranch(repoPath, input);
  }

  cherryPickCommit(
    repoPath: string,
    input: CherryPickInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).cherryPickCommit(repoPath, input);
  }

  abortOperation(
    repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).abortOperation(repoPath, operation);
  }

  continueOperation(
    repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).continueOperation(repoPath, operation);
  }

  skipOperation(
    repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).skipOperation(repoPath, operation);
  }

  getInteractiveRebasePlan(
    repoPath: string,
    baseCommit: string | null,
  ): Promise<Result<InteractiveRebasePlan, AppError>> {
    return this.resolve(repoPath).getInteractiveRebasePlan(repoPath, baseCommit);
  }

  executeInteractiveRebase(
    repoPath: string,
    input: ExecuteInteractiveRebaseInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).executeInteractiveRebase(repoPath, input);
  }

  getConflictDetails(
    repoPath: string,
    filePath: string,
  ): Promise<Result<ConflictFileDetails, AppError>> {
    return this.resolve(repoPath).getConflictDetails(repoPath, filePath);
  }

  resolveConflict(
    repoPath: string,
    input: ResolveConflictInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).resolveConflict(repoPath, input);
  }

  fetch(
    repoPath: string,
    input: FetchInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).fetch(repoPath, input, onProgress);
  }

  pull(
    repoPath: string,
    input: PullInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).pull(repoPath, input, onProgress);
  }

  push(
    repoPath: string,
    input: PushInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).push(repoPath, input, onProgress);
  }

  createShelf(
    repoPath: string,
    input: CreateShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).createShelf(repoPath, input);
  }

  applyShelf(
    repoPath: string,
    input: ApplyShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).applyShelf(repoPath, input);
  }

  dropShelf(
    repoPath: string,
    input: DropShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).dropShelf(repoPath, input);
  }

  applyPatch(
    repoPath: string,
    input: ApplyPatchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).applyPatch(repoPath, input);
  }

  listSubmodules(repoPath: string): Promise<Result<SubmoduleInfo[], AppError>> {
    return this.resolve(repoPath).listSubmodules(repoPath);
  }

  initSubmodule(
    repoPath: string,
    input: InitSubmoduleInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).initSubmodule(repoPath, input);
  }

  updateSubmodule(
    repoPath: string,
    input: UpdateSubmoduleInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).updateSubmodule(repoPath, input);
  }

  listWorktrees(repoPath: string): Promise<Result<WorktreeInfo[], AppError>> {
    return this.resolve(repoPath).listWorktrees(repoPath);
  }

  addWorktree(
    repoPath: string,
    input: AddWorktreeInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).addWorktree(repoPath, input);
  }

  removeWorktree(
    repoPath: string,
    input: RemoveWorktreeInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    return this.resolve(repoPath).removeWorktree(repoPath, input);
  }
}

export interface AppContainer {
  getInitialState(): Promise<Result<InitialWorkspaceStateDto, AppError>>;
  openRepository(repoPath: string): Promise<Result<WorkspaceSnapshot, AppError>>;
  activateTab(
    repoPath: string,
    includeSnapshot?: boolean,
  ): Promise<Result<TabMutationResultDto, AppError>>;
  closeTab(repoPath: string): Promise<Result<TabMutationResultDto, AppError>>;
  switchToDemo(): Promise<Result<WorkspaceSnapshot, AppError>>;
  setTheme(theme: WorkspaceTheme): Promise<Result<WorkspaceTheme, AppError>>;
  getSettings(): Promise<Result<WorkspaceSettingsDto, AppError>>;
  setUiFontSize(fontSize: number): Promise<Result<number, AppError>>;
  getSnapshot(
    repoPath: string,
    filter?: CommitFilter,
  ): Promise<Result<WorkspaceSnapshot, AppError>>;
  getCommitLogPage(input: {
    repoPath: string;
    filter?: CommitFilter;
    cursor?: DagLayoutCursor | null;
  }): Promise<Result<CommitLogPageOutput, AppError>>;
  getCommitDetails(repoPath: string, commitHash: string): Promise<Result<CommitDetails, AppError>>;
  getFileDiff(input: GetFileDiffInput): Promise<Result<FileDiff, AppError>>;
  getFileHistory(input: GetFileHistoryInput): Promise<Result<FileHistoryResult, AppError>>;
  getFileBlame(input: GetFileBlameInput): Promise<Result<FileBlameResult, AppError>>;
  commitChanges(input: CreateCommitInput): Promise<Result<CreateCommitOutput, AppError>>;
  checkout(input: CheckoutUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  createBranch(input: CreateBranchUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  deleteBranch(input: DeleteBranchUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  mergeBranch(input: MergeBranchUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  rebaseBranch(input: RebaseBranchUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  cherryPickCommit(input: CherryPickUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  abortOperation(
    input: AbortOperationUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>>;
  continueOperation(
    input: ContinueOperationUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>>;
  skipOperation(input: SkipOperationUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  getInteractiveRebasePlan(
    input: GetInteractiveRebasePlanInput,
  ): Promise<Result<InteractiveRebasePlan, AppError>>;
  executeInteractiveRebase(
    input: ExecuteInteractiveRebaseUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>>;
  getConflictDetails(
    input: GetConflictDetailsInput,
  ): Promise<Result<ConflictFileDetails, AppError>>;
  resolveConflict(
    input: ResolveConflictUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>>;
  fetch(
    input: FetchUseCaseInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutput, AppError>>;
  pull(
    input: PullUseCaseInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutput, AppError>>;
  push(
    input: PushUseCaseInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutput, AppError>>;
  createShelf(input: CreateShelfUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  applyShelf(input: ApplyShelfUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  dropShelf(input: DropShelfUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  applyHunk(input: ApplyHunkActionInput): Promise<Result<BranchOperationOutput, AppError>>;
  listSubmodules(repoPath: string): Promise<Result<SubmoduleInfo[], AppError>>;
  initSubmodule(input: InitSubmoduleUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  updateSubmodule(
    input: UpdateSubmoduleUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>>;
  listWorktrees(repoPath: string): Promise<Result<WorktreeInfo[], AppError>>;
  addWorktree(input: AddWorktreeUseCaseInput): Promise<Result<BranchOperationOutput, AppError>>;
  removeWorktree(
    input: RemoveWorktreeUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>>;
  createChangelist(repoPath: string, name: string): Promise<Result<Changelist[], AppError>>;
  moveFileToChangelist(
    repoPath: string,
    filePath: string,
    targetChangelistId: string,
  ): Promise<Result<Changelist[], AppError>>;
  setActiveChangelist(
    repoPath: string,
    changelistId: string,
  ): Promise<Result<Changelist[], AppError>>;
  deleteChangelist(repoPath: string, changelistId: string): Promise<Result<Changelist[], AppError>>;
}

export function createAppContainer(workspaceFilePath: string, appVersion: string): AppContainer {
  const demoAdapter = new DemoRepositoryAdapter();
  const cliAdapter = new GitCliAdapter();
  const gitAdapter = new RoutingGitRepositoryAdapter(demoAdapter, cliAdapter);
  const store = new JsonWorkspaceStore(workspaceFilePath);

  const getWorkspaceSnapshot = new GetWorkspaceSnapshotUseCase(gitAdapter, store);
  const getCommitLogUseCase = new GetCommitLogUseCase(gitAdapter);
  const manageWorkspaceTabs = new ManageWorkspaceTabsUseCase(getWorkspaceSnapshot, store);
  const getFileDiffUseCase = new GetFileDiffUseCase(gitAdapter);
  const getFileHistoryUseCase = new GetFileHistoryUseCase(gitAdapter);
  const getFileBlameUseCase = new GetFileBlameUseCase(gitAdapter);
  const createCommitUseCase = new CreateCommitUseCase(gitAdapter, getWorkspaceSnapshot);
  const manageChangelistUseCase = new ManageChangelistUseCase(gitAdapter, store);
  const checkoutUseCase = new CheckoutUseCase(gitAdapter, getWorkspaceSnapshot);
  const createBranchUseCase = new CreateBranchUseCase(gitAdapter, getWorkspaceSnapshot);
  const deleteBranchUseCase = new DeleteBranchUseCase(gitAdapter, getWorkspaceSnapshot);
  const integrateBranchUseCase = new IntegrateBranchUseCase(gitAdapter, getWorkspaceSnapshot);
  const interactiveRebaseUseCase = new InteractiveRebaseUseCase(gitAdapter, getWorkspaceSnapshot);
  const remoteSyncUseCase = new RemoteSyncUseCase(gitAdapter, getWorkspaceSnapshot);
  const manageShelfUseCase = new ManageShelfUseCase(gitAdapter, getWorkspaceSnapshot);
  const applyHunkActionUseCase = new ApplyHunkActionUseCase(gitAdapter, getWorkspaceSnapshot);
  const getConflictDetailsUseCase = new GetConflictDetailsUseCase(gitAdapter);
  const resolveConflictUseCase = new ResolveConflictUseCase(gitAdapter, getWorkspaceSnapshot);
  const manageSubmodulesUseCase = new ManageSubmodulesUseCase(gitAdapter, getWorkspaceSnapshot);
  const manageWorktreesUseCase = new ManageWorktreesUseCase(gitAdapter, getWorkspaceSnapshot);

  function enrichTabsWithSnapshot(
    tabs: readonly WorkspaceTabRecord[],
    snapshot: WorkspaceSnapshot | null,
  ): WorkspaceTabDto[] {
    return tabs.map((tab) =>
      snapshot && tab.path === snapshot.repository.path
        ? {
            path: tab.path,
            name: snapshot.repository.name,
            isDemo: snapshot.repository.isDemo,
            currentBranch: snapshot.repository.currentBranch,
          }
        : {
            path: tab.path,
            name: tab.name,
            isDemo: tab.isDemo,
          },
    );
  }

  return {
    async getInitialState(): Promise<Result<InitialWorkspaceStateDto, AppError>> {
      const persisted = await store.loadState();

      const tabChecks = await Promise.all(
        persisted.openTabs.map(async (tab) => {
          if (tab.isDemo || tab.path.startsWith('demo://')) {
            return { tab, valid: true };
          }
          const validRes = await gitAdapter.isValidRepository(tab.path);
          return { tab, valid: !isErr(validRes) && validRes.value };
        }),
      );

      const validTabs = tabChecks.filter((entry) => entry.valid).map((entry) => entry.tab);
      const demoFallback: WorkspaceTabRecord = {
        name: DEMO_REPO_NAME,
        path: DEMO_REPO_PATH,
        isDemo: true,
      };
      let reconciled = WorkspaceTabManager.reconcile(
        validTabs,
        validTabs.some((t) => t.path === persisted.activeRepoPath)
          ? persisted.activeRepoPath
          : (validTabs[0]?.path ?? DEMO_REPO_PATH),
        demoFallback,
      );

      let targetPath = reconciled.activeRepoPath;
      let snapshotRes = await getWorkspaceSnapshot.execute(targetPath);

      if (isErr(snapshotRes)) {
        // Fallback cleanly to Demo Workspace if active folder could not load
        const remainingTabs = reconciled.openTabs.filter((t) => t.path !== targetPath);
        reconciled = WorkspaceTabManager.reconcile(
          remainingTabs,
          remainingTabs[0]?.path ?? DEMO_REPO_PATH,
          demoFallback,
        );
        targetPath = reconciled.activeRepoPath;
        snapshotRes = await getWorkspaceSnapshot.execute(targetPath);
        if (isErr(snapshotRes)) {
          targetPath = DEMO_REPO_PATH;
          reconciled = { openTabs: [demoFallback], activeRepoPath: DEMO_REPO_PATH };
          snapshotRes = await getWorkspaceSnapshot.execute(DEMO_REPO_PATH);
          if (isErr(snapshotRes)) {
            return snapshotRes;
          }
        }
      }

      const tabsChanged =
        reconciled.activeRepoPath !== persisted.activeRepoPath ||
        reconciled.openTabs.length !== persisted.openTabs.length ||
        reconciled.openTabs.some((t, idx) => persisted.openTabs[idx]?.path !== t.path);

      if (tabsChanged) {
        await store.saveTabs(reconciled.openTabs, reconciled.activeRepoPath);
      }

      const recentRepositories =
        persisted.recentRepositories.length > 0
          ? [...persisted.recentRepositories]
          : [
              {
                name: DEMO_REPO_NAME,
                path: DEMO_REPO_PATH,
                isDemo: true,
                lastOpenedAt: new Date().toISOString(),
              },
            ];

      return ok({
        appVersion,
        theme: persisted.theme,
        uiFontSize: persisted.uiFontSize,
        activeRepoPath: targetPath,
        openTabs: enrichTabsWithSnapshot(reconciled.openTabs, snapshotRes.value),
        recentRepositories,
        snapshot: snapshotRes.value as InitialWorkspaceStateDto['snapshot'],
      });
    },

    openRepository(repoPath: string) {
      return manageWorkspaceTabs.openTab(repoPath);
    },

    async activateTab(
      repoPath: string,
      includeSnapshot = true,
    ): Promise<Result<TabMutationResultDto, AppError>> {
      const res = await manageWorkspaceTabs.activateTab(repoPath, {
        loadSnapshot: includeSnapshot,
      });
      if (isErr(res)) return res;
      return ok({
        openTabs: enrichTabsWithSnapshot(res.value.openTabs, res.value.snapshot),
        activeRepoPath: res.value.activeRepoPath,
        snapshot: res.value.snapshot as TabMutationResultDto['snapshot'],
      });
    },

    async closeTab(repoPath: string): Promise<Result<TabMutationResultDto, AppError>> {
      const res = await manageWorkspaceTabs.closeTab(repoPath);
      if (isErr(res)) return res;
      return ok({
        openTabs: enrichTabsWithSnapshot(res.value.openTabs, res.value.snapshot),
        activeRepoPath: res.value.activeRepoPath,
        snapshot: res.value.snapshot as TabMutationResultDto['snapshot'],
      });
    },

    switchToDemo() {
      return manageWorkspaceTabs.openTab(DEMO_REPO_PATH);
    },

    async setTheme(theme: WorkspaceTheme): Promise<Result<WorkspaceTheme, AppError>> {
      const saved = await store.setTheme(theme);
      return ok(saved);
    },

    async getSettings(): Promise<Result<WorkspaceSettingsDto, AppError>> {
      const persisted = await store.loadState();
      return ok({
        theme: persisted.theme,
        uiFontSize: persisted.uiFontSize,
      });
    },

    async setUiFontSize(fontSize: number): Promise<Result<number, AppError>> {
      const saved = await store.setUiFontSize(fontSize);
      return ok(saved);
    },

    getSnapshot(repoPath: string, filter?: CommitFilter) {
      return getWorkspaceSnapshot.execute(repoPath, filter);
    },

    getCommitLogPage(input: {
      repoPath: string;
      filter?: CommitFilter;
      cursor?: DagLayoutCursor | null;
    }) {
      return getCommitLogUseCase.executePage(input.repoPath, input.filter, input.cursor);
    },

    getCommitDetails(repoPath: string, commitHash: string) {
      return gitAdapter.getCommitDetails(repoPath, commitHash);
    },

    getFileDiff(input: GetFileDiffInput) {
      return getFileDiffUseCase.execute(input);
    },

    getFileHistory(input: GetFileHistoryInput) {
      return getFileHistoryUseCase.execute(input);
    },

    getFileBlame(input: GetFileBlameInput) {
      return getFileBlameUseCase.execute(input);
    },

    commitChanges(input: CreateCommitInput) {
      return createCommitUseCase.execute(input);
    },

    checkout(input: CheckoutUseCaseInput) {
      return checkoutUseCase.execute(input);
    },

    createBranch(input: CreateBranchUseCaseInput) {
      return createBranchUseCase.execute(input);
    },

    deleteBranch(input: DeleteBranchUseCaseInput) {
      return deleteBranchUseCase.execute(input);
    },

    mergeBranch(input: MergeBranchUseCaseInput) {
      return integrateBranchUseCase.merge(input);
    },

    rebaseBranch(input: RebaseBranchUseCaseInput) {
      return integrateBranchUseCase.rebase(input);
    },

    cherryPickCommit(input: CherryPickUseCaseInput) {
      return integrateBranchUseCase.cherryPick(input);
    },

    abortOperation(input: AbortOperationUseCaseInput) {
      return integrateBranchUseCase.abortOperation(input);
    },

    continueOperation(input: ContinueOperationUseCaseInput) {
      return integrateBranchUseCase.continueOperation(input);
    },

    skipOperation(input: SkipOperationUseCaseInput) {
      return integrateBranchUseCase.skipOperation(input);
    },

    getInteractiveRebasePlan(input: GetInteractiveRebasePlanInput) {
      return interactiveRebaseUseCase.getPlan(input);
    },

    executeInteractiveRebase(input: ExecuteInteractiveRebaseUseCaseInput) {
      return interactiveRebaseUseCase.execute(input);
    },

    getConflictDetails(input: GetConflictDetailsInput) {
      return getConflictDetailsUseCase.execute(input);
    },

    resolveConflict(input: ResolveConflictUseCaseInput) {
      return resolveConflictUseCase.execute(input);
    },

    fetch(input: FetchUseCaseInput, onProgress?: RemoteProgressCallback) {
      return remoteSyncUseCase.fetch(input, onProgress);
    },

    pull(input: PullUseCaseInput, onProgress?: RemoteProgressCallback) {
      return remoteSyncUseCase.pull(input, onProgress);
    },

    push(input: PushUseCaseInput, onProgress?: RemoteProgressCallback) {
      return remoteSyncUseCase.push(input, onProgress);
    },

    createShelf(input: CreateShelfUseCaseInput) {
      return manageShelfUseCase.createShelf(input);
    },

    applyShelf(input: ApplyShelfUseCaseInput) {
      return manageShelfUseCase.applyShelf(input);
    },

    dropShelf(input: DropShelfUseCaseInput) {
      return manageShelfUseCase.dropShelf(input);
    },

    applyHunk(input: ApplyHunkActionInput) {
      return applyHunkActionUseCase.execute(input);
    },

    listSubmodules(repoPath: string) {
      return manageSubmodulesUseCase.list(repoPath);
    },

    initSubmodule(input: InitSubmoduleUseCaseInput) {
      return manageSubmodulesUseCase.init(input);
    },

    updateSubmodule(input: UpdateSubmoduleUseCaseInput) {
      return manageSubmodulesUseCase.update(input);
    },

    listWorktrees(repoPath: string) {
      return manageWorktreesUseCase.list(repoPath);
    },

    addWorktree(input: AddWorktreeUseCaseInput) {
      return manageWorktreesUseCase.add(input);
    },

    removeWorktree(input: RemoveWorktreeUseCaseInput) {
      return manageWorktreesUseCase.remove(input);
    },

    createChangelist(repoPath: string, name: string) {
      return manageChangelistUseCase.createChangelist(repoPath, name);
    },

    moveFileToChangelist(repoPath: string, filePath: string, targetChangelistId: string) {
      return manageChangelistUseCase.moveFile(repoPath, filePath, targetChangelistId);
    },

    setActiveChangelist(repoPath: string, changelistId: string) {
      return manageChangelistUseCase.setActive(repoPath, changelistId);
    },

    deleteChangelist(repoPath: string, changelistId: string) {
      return manageChangelistUseCase.deleteChangelist(repoPath, changelistId);
    },
  };
}
