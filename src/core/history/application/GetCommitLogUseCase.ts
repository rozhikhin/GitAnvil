import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import type { AppError } from '@shared/kernel/errors';
import { isErr, ok, type Result } from '@shared/kernel/result';
import type { CommitFilter } from '../domain/entities/Commit';
import { DagLayoutService, type DagLayoutResult } from '../domain/services/DagLayoutService';

export class GetCommitLogUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly dagLayoutService: DagLayoutService = new DagLayoutService(),
  ) {}

  async execute(
    repoPath: string,
    filter?: CommitFilter,
  ): Promise<Result<DagLayoutResult, AppError>> {
    const commitsResult = await this.gitRepository.getCommitLog(repoPath, filter);
    if (isErr(commitsResult)) {
      return commitsResult;
    }
    return ok(this.dagLayoutService.compute(commitsResult.value));
  }
}
