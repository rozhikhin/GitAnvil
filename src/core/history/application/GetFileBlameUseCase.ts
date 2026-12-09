import type { FileBlameResult } from '@core/history/domain/entities/FileBlame';
import { CommitHash } from '@core/history/domain/value-objects/CommitHash';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, type Result } from '@shared/kernel/result';

export interface GetFileBlameInput {
  readonly repoPath: string;
  readonly filePath: string;
  readonly commitHash?: string;
}

/**
 * Retrieves line-by-line Git Blame annotations for a file at HEAD/working tree or a specific commit.
 */
export class GetFileBlameUseCase {
  constructor(private readonly gitRepository: GitRepositoryPort) {}

  async execute(input: GetFileBlameInput): Promise<Result<FileBlameResult, AppError>> {
    const trimmed = input.filePath.trim();
    if (!trimmed) {
      return err(validationError('File path must not be empty'));
    }
    if (trimmed.startsWith('-')) {
      return err(validationError('File path must not start with "-"'));
    }

    let validatedHash: string | undefined;
    if (input.commitHash !== undefined) {
      const hashRes = CommitHash.create(input.commitHash);
      if (isErr(hashRes)) return hashRes;
      validatedHash = hashRes.value.value;
    }

    return this.gitRepository.getFileBlame(input.repoPath, trimmed, validatedHash);
  }
}
