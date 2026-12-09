import type { Branch } from '@core/branches/domain/entities/Branch';
import type { ShelfEntry } from '@core/branches/domain/entities/ShelfEntry';
import type { Tag } from '@core/branches/domain/entities/Tag';
import type { FileChange } from '@core/changes/domain/entities/FileChange';
import type { FileDiff } from '@core/changes/domain/entities/FileDiff';
import type { Commit, CommitDetails, CommitFilter } from '@core/history/domain/entities/Commit';
import type { AppError } from '@shared/kernel/errors';
import type { Result } from '@shared/kernel/result';
import type { RepositoryInfo } from '../entities/RepositoryInfo';

export interface GetFileDiffOptions {
  readonly commitHash?: string;
  readonly staged?: boolean;
  readonly stashRef?: string;
}

export interface CommitChangesInput {
  readonly message: string;
  readonly paths: readonly string[];
  readonly amend?: boolean;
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
  getShelfEntries(repoPath: string): Promise<Result<ShelfEntry[], AppError>>;
  commitChanges(repoPath: string, input: CommitChangesInput): Promise<Result<string, AppError>>;
}
