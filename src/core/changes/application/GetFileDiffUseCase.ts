import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import type { AppError } from '@shared/kernel/errors';
import type { Result } from '@shared/kernel/result';
import type { FileDiff } from '../domain/entities/FileDiff';

export interface GetFileDiffInput {
  readonly repoPath: string;
  readonly filePath: string;
  readonly commitHash?: string;
  readonly staged?: boolean;
  readonly stashRef?: string;
}

export class GetFileDiffUseCase {
  constructor(private readonly gitRepository: GitRepositoryPort) {}

  async execute(input: GetFileDiffInput): Promise<Result<FileDiff, AppError>> {
    return this.gitRepository.getFileDiff(input.repoPath, input.filePath, {
      commitHash: input.commitHash,
      staged: input.staged,
      stashRef: input.stashRef,
    });
  }
}
