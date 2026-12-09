import type { Branch } from '@core/branches/domain/entities/Branch';
import type {
  InteractiveRebasePlan,
  InteractiveRebaseStepInput,
} from '@core/branches/domain/entities/InteractiveRebase';
import type { ShelfEntry } from '@core/branches/domain/entities/ShelfEntry';
import type { Tag } from '@core/branches/domain/entities/Tag';
import type {
  ConflictFileDetails,
  ConflictLineEnding,
  ConflictResolutionMode,
} from '@core/changes/domain/entities/ConflictFile';
import type { FileChange } from '@core/changes/domain/entities/FileChange';
import type { FileDiff } from '@core/changes/domain/entities/FileDiff';
import type { Commit, CommitDetails, CommitFilter } from '@core/history/domain/entities/Commit';
import type { FileBlameResult } from '@core/history/domain/entities/FileBlame';
import type { FileHistoryResult } from '@core/history/domain/entities/FileHistory';
import type { AppError } from '@shared/kernel/errors';
import type { Result } from '@shared/kernel/result';
import type { ActiveGitOperation, RepositoryInfo } from '../entities/RepositoryInfo';
import type { SubmoduleInfo } from '../entities/SubmoduleInfo';
import type { WorktreeInfo } from '../entities/WorktreeInfo';

export type DiffScope = 'head' | 'unstaged' | 'staged';

export interface GetFileDiffOptions {
  readonly commitHash?: string;
  readonly staged?: boolean;
  readonly scope?: DiffScope;
  readonly stashRef?: string;
}

export interface CommitChangesInput {
  readonly message: string;
  readonly paths: readonly string[];
  readonly amend?: boolean;
}

export type CheckoutKind = 'branch' | 'remote-branch' | 'commit';

export interface CheckoutInput {
  readonly target: string;
  readonly kind?: CheckoutKind;
}

export interface CreateBranchInput {
  readonly name: string;
  readonly startPoint?: string;
  readonly checkout: boolean;
}

export interface DeleteBranchInput {
  readonly name: string;
  readonly force: boolean;
}

export interface MergeBranchInput {
  readonly sourceBranch: string;
  readonly noFastForward?: boolean;
}

export interface RebaseBranchInput {
  readonly ontoBranch: string;
}

export interface CherryPickInput {
  readonly commitHash: string;
}

export interface BranchOperationOutcome {
  readonly summary: string;
}

export type RemoteSyncOperation = 'fetch' | 'pull' | 'push';
export type PullStrategy = 'merge' | 'rebase' | 'ff-only';

export interface RemoteProgressEvent {
  readonly repoPath: string;
  readonly operation: RemoteSyncOperation;
  readonly phase: string;
  readonly percent: number | null;
  readonly finished: boolean;
}

export type RemoteProgressCallback = (event: RemoteProgressEvent) => void;

export interface FetchInput {
  readonly remote?: string;
  readonly prune: boolean;
}

export interface PullInput {
  readonly remote?: string;
  readonly branch?: string;
  readonly strategy: PullStrategy;
}

export interface PushInput {
  readonly remote?: string;
  readonly branch?: string;
  readonly setUpstream?: boolean;
  readonly forceWithLease?: boolean;
}

export interface CreateShelfInput {
  readonly name: string;
  readonly paths?: readonly string[];
  readonly includeUntracked: boolean;
}

export interface ApplyShelfInput {
  readonly shelfId: string;
  readonly pop: boolean;
}

export interface DropShelfInput {
  readonly shelfId: string;
}

export interface ApplyPatchInput {
  readonly filePath: string;
  readonly patch: string;
  readonly cached: boolean;
  readonly reverse: boolean;
}

export interface ResolveConflictInput {
  readonly filePath: string;
  readonly resolutionMode: ConflictResolutionMode;
  readonly resolvedContent?: string;
  readonly eol?: ConflictLineEnding;
}

export interface ExecuteInteractiveRebaseInput {
  readonly baseCommit: string | null;
  readonly entries: readonly InteractiveRebaseStepInput[];
  readonly todoContent: string;
  readonly messageQueue: readonly (string | null)[];
}

export interface InitSubmoduleInput {
  readonly path?: string;
}

export interface UpdateSubmoduleInput {
  readonly path?: string;
  readonly init: boolean;
  readonly recursive: boolean;
}

export interface AddWorktreeInput {
  readonly path: string;
  readonly branch?: string;
  readonly newBranch?: string;
  readonly detach?: boolean;
}

export interface RemoveWorktreeInput {
  readonly worktreePath: string;
  readonly force: boolean;
}

/**
 * Hexagonal port abstracting Git repository operations away from CLI / libgit2 / demo backends.
 */
export interface GitRepositoryPort {
  isValidRepository(repoPath: string): Promise<Result<boolean, AppError>>;
  getRepositoryInfo(repoPath: string): Promise<Result<RepositoryInfo, AppError>>;
  getBranches(repoPath: string): Promise<Result<Branch[], AppError>>;
  getTags(repoPath: string): Promise<Result<Tag[], AppError>>;
  getCommitLog(repoPath: string, filter?: CommitFilter): Promise<Result<Commit[], AppError>>;
  getCommitDetails(repoPath: string, commitHash: string): Promise<Result<CommitDetails, AppError>>;
  getWorkingTreeChanges(repoPath: string): Promise<Result<FileChange[], AppError>>;
  getFileDiff(
    repoPath: string,
    filePath: string,
    options?: GetFileDiffOptions,
  ): Promise<Result<FileDiff, AppError>>;
  getFileHistory(
    repoPath: string,
    filePath: string,
    limit?: number,
  ): Promise<Result<FileHistoryResult, AppError>>;
  getFileBlame(
    repoPath: string,
    filePath: string,
    commitHash?: string,
  ): Promise<Result<FileBlameResult, AppError>>;
  getShelfEntries(repoPath: string): Promise<Result<ShelfEntry[], AppError>>;
  commitChanges(repoPath: string, input: CommitChangesInput): Promise<Result<string, AppError>>;
  checkout(
    repoPath: string,
    input: CheckoutInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  createBranch(
    repoPath: string,
    input: CreateBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  deleteBranch(
    repoPath: string,
    input: DeleteBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  mergeBranch(
    repoPath: string,
    input: MergeBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  rebaseBranch(
    repoPath: string,
    input: RebaseBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  cherryPickCommit(
    repoPath: string,
    input: CherryPickInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  abortOperation(
    repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  continueOperation(
    repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  skipOperation(
    repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  getInteractiveRebasePlan(
    repoPath: string,
    baseCommit: string | null,
  ): Promise<Result<InteractiveRebasePlan, AppError>>;
  executeInteractiveRebase(
    repoPath: string,
    input: ExecuteInteractiveRebaseInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  getConflictDetails(
    repoPath: string,
    filePath: string,
  ): Promise<Result<ConflictFileDetails, AppError>>;
  resolveConflict(
    repoPath: string,
    input: ResolveConflictInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  fetch(
    repoPath: string,
    input: FetchInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  pull(
    repoPath: string,
    input: PullInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  push(
    repoPath: string,
    input: PushInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  createShelf(
    repoPath: string,
    input: CreateShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  applyShelf(
    repoPath: string,
    input: ApplyShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  dropShelf(
    repoPath: string,
    input: DropShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  applyPatch(
    repoPath: string,
    input: ApplyPatchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  listSubmodules(repoPath: string): Promise<Result<SubmoduleInfo[], AppError>>;
  initSubmodule(
    repoPath: string,
    input: InitSubmoduleInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  updateSubmodule(
    repoPath: string,
    input: UpdateSubmoduleInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  listWorktrees(repoPath: string): Promise<Result<WorktreeInfo[], AppError>>;
  addWorktree(
    repoPath: string,
    input: AddWorktreeInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
  removeWorktree(
    repoPath: string,
    input: RemoveWorktreeInput,
  ): Promise<Result<BranchOperationOutcome, AppError>>;
}
