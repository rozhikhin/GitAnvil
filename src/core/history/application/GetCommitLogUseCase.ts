import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import type { AppError } from '@shared/kernel/errors';
import { isErr, ok, type Result } from '@shared/kernel/result';
import type { CommitFilter } from '../domain/entities/Commit';
import {
  DagLayoutService,
  type DagLayoutCursor,
  type DagLayoutPageResult,
  type DagLayoutResult,
} from '../domain/services/DagLayoutService';

export const DEFAULT_COMMIT_LOG_PAGE_SIZE = 200;

export interface CommitLogPageOutput extends DagLayoutPageResult {
  readonly hasMore: boolean;
  readonly nextSkip: number;
}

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

  async executePage(
    repoPath: string,
    filter?: CommitFilter,
    cursor?: DagLayoutCursor | null,
  ): Promise<Result<CommitLogPageOutput, AppError>> {
    const limit = Math.max(1, Math.min(5000, filter?.limit ?? DEFAULT_COMMIT_LOG_PAGE_SIZE));
    const skip = Math.max(0, filter?.skip ?? 0);

    const commitsResult = await this.gitRepository.getCommitLog(repoPath, {
      ...filter,
      skip,
      limit: limit + 1,
    });
    if (isErr(commitsResult)) {
      return commitsResult;
    }

    const rawCommits = commitsResult.value;
    const hasMore = rawCommits.length > limit;
    const pageCommits = hasMore ? rawCommits.slice(0, limit) : rawCommits;
    const isTextOrAuthorFiltered = Boolean(filter?.query?.trim() || filter?.author?.trim());

    const layout = this.dagLayoutService.computePage(pageCommits, {
      cursor: skip > 0 ? (cursor ?? null) : null,
      hasMore,
      restrictToKnownHashes: isTextOrAuthorFiltered || !hasMore,
    });

    return ok({
      rows: layout.rows,
      maxLanes: layout.maxLanes,
      hasMore,
      nextSkip: skip + pageCommits.length,
      cursor: layout.cursor,
    });
  }
}
