import type { AppError } from '../kernel/errors';
import type { Result } from '../kernel/result';
import type {
  ChangelistDto,
  CommitDetailsDto,
  CommitRequestDto,
  CommitResultDto,
  CreateChangelistRequestDto,
  DeleteChangelistRequestDto,
  FileDiffDto,
  GetCommitDetailsRequestDto,
  GetFileDiffRequestDto,
  GetSnapshotRequestDto,
  InitialWorkspaceStateDto,
  MoveFileToChangelistRequestDto,
  OpenRepositoryRequestDto,
  SetActiveChangelistRequestDto,
  SetThemeRequestDto,
  ThemeMode,
  WorkspaceSnapshotDto,
} from './schemas';

export interface GitAnvilApi {
  getInitialState(): Promise<Result<InitialWorkspaceStateDto, AppError>>;
  openRepository(req: OpenRepositoryRequestDto): Promise<Result<WorkspaceSnapshotDto, AppError>>;
  selectDirectory(): Promise<Result<string | null, AppError>>;
  switchToDemo(): Promise<Result<WorkspaceSnapshotDto, AppError>>;
  setTheme(req: SetThemeRequestDto): Promise<Result<ThemeMode, AppError>>;
  getSnapshot(req: GetSnapshotRequestDto): Promise<Result<WorkspaceSnapshotDto, AppError>>;
  getCommitDetails(req: GetCommitDetailsRequestDto): Promise<Result<CommitDetailsDto, AppError>>;
  getFileDiff(req: GetFileDiffRequestDto): Promise<Result<FileDiffDto, AppError>>;
  commit(req: CommitRequestDto): Promise<Result<CommitResultDto, AppError>>;
  createChangelist(req: CreateChangelistRequestDto): Promise<Result<ChangelistDto[], AppError>>;
  moveFileToChangelist(
    req: MoveFileToChangelistRequestDto,
  ): Promise<Result<ChangelistDto[], AppError>>;
  setActiveChangelist(
    req: SetActiveChangelistRequestDto,
  ): Promise<Result<ChangelistDto[], AppError>>;
  deleteChangelist(req: DeleteChangelistRequestDto): Promise<Result<ChangelistDto[], AppError>>;
}
