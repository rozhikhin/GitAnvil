import type { FileHistoryResult } from '@core/history/domain/entities/FileHistory';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, type Result } from '@shared/kernel/result';

export interface GetFileHistoryInput {
  readonly repoPath: string;
  readonly filePath: string;
  readonly limit?: number;
}

/**
 * Retrieves commit history for a specific file path (following renames).
 */
export class GetFileHistoryUseCase {
  constructor(private readonly gitRepository: GitRepositoryPort) {}

  async execute(input: GetFileHistoryInput): Promise<Result<FileHistoryResult, AppError>> {
    const trimmed = input.filePath.trim();
    if (!trimmed) {
      return err(validationError('File path must not be empty'));
    }
    if (trimmed.startsWith('-')) {
      return err(validationError('File path must not start with "-"'));
    }

    const limit = input.limit ?? 100;
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
      return err(validationError('File history limit must be an integer between 1 and 500'));
    }

    return this.gitRepository.getFileHistory(input.repoPath, trimmed, limit);
  }
}
