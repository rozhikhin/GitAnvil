import type { DiffScope, GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import type { AppError } from '@shared/kernel/errors';
import type { Result } from '@shared/kernel/result';
import type { FileDiff } from '../domain/entities/FileDiff';

export interface GetFileDiffInput {
  readonly repoPath: string;
  readonly filePath: string;
  readonly commitHash?: string;
  readonly staged?: boolean;
  readonly scope?: DiffScope;
  readonly stashRef?: string;
}

export class GetFileDiffUseCase {
  constructor(private readonly gitRepository: GitRepositoryPort) {}

  async execute(input: GetFileDiffInput): Promise<Result<FileDiff, AppError>> {
    return this.gitRepository.getFileDiff(input.repoPath, input.filePath, {
      ...(input.commitHash !== undefined ? { commitHash: input.commitHash } : {}),
      ...(input.staged !== undefined ? { staged: input.staged } : {}),
      ...(input.scope !== undefined ? { scope: input.scope } : {}),
      ...(input.stashRef !== undefined ? { stashRef: input.stashRef } : {}),
    });
  }
}
