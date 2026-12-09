import type { ConflictFileDetails } from '@core/changes/domain/entities/ConflictFile';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, type Result } from '@shared/kernel/result';

export interface GetConflictDetailsInput {
  readonly repoPath: string;
  readonly filePath: string;
}

/**
 * Loads 3-way conflict details (`:1:` Base, `:2:` Ours, `:3:` Theirs, and parsed segments).
 */
export class GetConflictDetailsUseCase {
  constructor(private readonly gitRepository: GitRepositoryPort) {}

  async execute(input: GetConflictDetailsInput): Promise<Result<ConflictFileDetails, AppError>> {
    const trimmed = input.filePath.trim();
    if (!trimmed) {
      return err(validationError('Conflicted file path must not be empty'));
    }
    if (trimmed.startsWith('-')) {
      return err(validationError('Conflicted file path must not start with "-"'));
    }
    return this.gitRepository.getConflictDetails(input.repoPath, trimmed);
  }
}
