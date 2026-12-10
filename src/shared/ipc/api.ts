import type { AppError } from '../kernel/errors';
import type { Result } from '../kernel/result';
import type {
  AbortOperationRequestDto,
  ActivateTabRequestDto,
  AddWorktreeRequestDto,
  ApplyHunkRequestDto,
  ApplyShelfRequestDto,
  BranchOperationResultDto,
  ChangelistDto,
  CheckoutRequestDto,
  CherryPickRequestDto,
  CloseTabRequestDto,
  CommitDetailsDto,
  CommitLogPageResultDto,
  CommitRequestDto,
  CommitResultDto,
  ConflictFileDetailsDto,
  ContinueOperationRequestDto,
  CreateBranchRequestDto,
  CreateChangelistRequestDto,
  CreateShelfRequestDto,
  DeleteBranchRequestDto,
  DeleteChangelistRequestDto,
  DropShelfRequestDto,
  ExecuteInteractiveRebaseRequestDto,
  FetchRequestDto,
  FileBlameResultDto,
  FileDiffDto,
  FileHistoryResultDto,
  GetCommitDetailsRequestDto,
  GetCommitLogPageRequestDto,
  GetConflictDetailsRequestDto,
  GetFileBlameRequestDto,
  GetFileDiffRequestDto,
  GetFileHistoryRequestDto,
  GetInteractiveRebasePlanRequestDto,
  GetSnapshotRequestDto,
  InitSubmoduleRequestDto,
  InitialWorkspaceStateDto,
  InteractiveRebasePlanDto,
  ListSubmodulesRequestDto,
  ListWorktreesRequestDto,
  MergeBranchRequestDto,
  MoveFileToChangelistRequestDto,
  OpenRepositoryRequestDto,
  PullRequestDto,
  PushRequestDto,
  RebaseBranchRequestDto,
  RemoteProgressEventDto,
  RemoveWorktreeRequestDto,
  ResolveConflictRequestDto,
  SetActiveChangelistRequestDto,
  SetThemeRequestDto,
  SetUiFontSizeRequestDto,
  SkipOperationRequestDto,
  SubmoduleInfoDto,
  TabMutationResultDto,
  ThemeMode,
  UpdateSubmoduleRequestDto,
  WorkspaceSettingsDto,
  WorkspaceSnapshotDto,
  WorktreeInfoDto,
} from './schemas';

export interface GitAnvilApi {
  getInitialState(): Promise<Result<InitialWorkspaceStateDto, AppError>>;
  openRepository(req: OpenRepositoryRequestDto): Promise<Result<WorkspaceSnapshotDto, AppError>>;
  activateTab(req: ActivateTabRequestDto): Promise<Result<TabMutationResultDto, AppError>>;
  closeTab(req: CloseTabRequestDto): Promise<Result<TabMutationResultDto, AppError>>;
  selectDirectory(): Promise<Result<string | null, AppError>>;
  switchToDemo(): Promise<Result<WorkspaceSnapshotDto, AppError>>;
  setTheme(req: SetThemeRequestDto): Promise<Result<ThemeMode, AppError>>;
  getSettings(): Promise<Result<WorkspaceSettingsDto, AppError>>;
  setUiFontSize(req: SetUiFontSizeRequestDto): Promise<Result<number, AppError>>;
  openSettingsWindow(): Promise<Result<void, AppError>>;
  onSettingsChanged(listener: (settings: WorkspaceSettingsDto) => void): () => void;
  getSnapshot(req: GetSnapshotRequestDto): Promise<Result<WorkspaceSnapshotDto, AppError>>;
  getCommitLogPage(
    req: GetCommitLogPageRequestDto,
  ): Promise<Result<CommitLogPageResultDto, AppError>>;
  getCommitDetails(req: GetCommitDetailsRequestDto): Promise<Result<CommitDetailsDto, AppError>>;
  getFileDiff(req: GetFileDiffRequestDto): Promise<Result<FileDiffDto, AppError>>;
  getFileHistory(req: GetFileHistoryRequestDto): Promise<Result<FileHistoryResultDto, AppError>>;
  getFileBlame(req: GetFileBlameRequestDto): Promise<Result<FileBlameResultDto, AppError>>;
  commit(req: CommitRequestDto): Promise<Result<CommitResultDto, AppError>>;
  checkout(req: CheckoutRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  createBranch(req: CreateBranchRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  deleteBranch(req: DeleteBranchRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  mergeBranch(req: MergeBranchRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  rebaseBranch(req: RebaseBranchRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  cherryPickCommit(req: CherryPickRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  abortOperation(
    req: AbortOperationRequestDto,
  ): Promise<Result<BranchOperationResultDto, AppError>>;
  continueOperation(
    req: ContinueOperationRequestDto,
  ): Promise<Result<BranchOperationResultDto, AppError>>;
  skipOperation(req: SkipOperationRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  getInteractiveRebasePlan(
    req: GetInteractiveRebasePlanRequestDto,
  ): Promise<Result<InteractiveRebasePlanDto, AppError>>;
  executeInteractiveRebase(
    req: ExecuteInteractiveRebaseRequestDto,
  ): Promise<Result<BranchOperationResultDto, AppError>>;
  getConflictDetails(
    req: GetConflictDetailsRequestDto,
  ): Promise<Result<ConflictFileDetailsDto, AppError>>;
  resolveConflict(
    req: ResolveConflictRequestDto,
  ): Promise<Result<BranchOperationResultDto, AppError>>;
  fetch(req: FetchRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  pull(req: PullRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  push(req: PushRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  onRemoteProgress(listener: (event: RemoteProgressEventDto) => void): () => void;
  listSubmodules(req: ListSubmodulesRequestDto): Promise<Result<SubmoduleInfoDto[], AppError>>;
  initSubmodule(req: InitSubmoduleRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  updateSubmodule(
    req: UpdateSubmoduleRequestDto,
  ): Promise<Result<BranchOperationResultDto, AppError>>;
  listWorktrees(req: ListWorktreesRequestDto): Promise<Result<WorktreeInfoDto[], AppError>>;
  addWorktree(req: AddWorktreeRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  removeWorktree(
    req: RemoveWorktreeRequestDto,
  ): Promise<Result<BranchOperationResultDto, AppError>>;
  createChangelist(req: CreateChangelistRequestDto): Promise<Result<ChangelistDto[], AppError>>;
  moveFileToChangelist(
    req: MoveFileToChangelistRequestDto,
  ): Promise<Result<ChangelistDto[], AppError>>;
  setActiveChangelist(
    req: SetActiveChangelistRequestDto,
  ): Promise<Result<ChangelistDto[], AppError>>;
  deleteChangelist(req: DeleteChangelistRequestDto): Promise<Result<ChangelistDto[], AppError>>;
  createShelf(req: CreateShelfRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  applyShelf(req: ApplyShelfRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  dropShelf(req: DropShelfRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
  applyHunk(req: ApplyHunkRequestDto): Promise<Result<BranchOperationResultDto, AppError>>;
}
