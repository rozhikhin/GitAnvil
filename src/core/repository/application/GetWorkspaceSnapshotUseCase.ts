import type { Branch } from '@core/branches/domain/entities/Branch';
import type { ShelfEntry } from '@core/branches/domain/entities/ShelfEntry';
import type { Tag } from '@core/branches/domain/entities/Tag';
import {
  ChangelistManager,
  type Changelist,
} from '@core/changes/domain/aggregates/ChangelistManager';
import { DEFAULT_COMMIT_LOG_PAGE_SIZE } from '@core/history/application/GetCommitLogUseCase';
import type { CommitFilter } from '@core/history/domain/entities/Commit';
import {
  DagLayoutService,
  type CommitGraphRow,
  type DagLayoutCursor,
} from '@core/history/domain/services/DagLayoutService';
import type { AppError } from '@shared/kernel/errors';
import { isErr, ok, type Result } from '@shared/kernel/result';
import type { RepositoryInfo } from '../domain/entities/RepositoryInfo';
import type { GitRepositoryPort } from '../domain/ports/GitRepositoryPort';
import type { WorkspaceStorePort } from '../domain/ports/WorkspaceStorePort';
import { RepoPath } from '../domain/value-objects/RepoPath';

export interface WorkspaceSnapshot {
  readonly repository: RepositoryInfo;
  readonly branches: readonly Branch[];
  readonly tags: readonly Tag[];
  readonly commitGraph: readonly CommitGraphRow[];
  readonly maxGraphLanes: number;
  readonly changelists: readonly Changelist[];
  readonly shelfEntries: readonly ShelfEntry[];
  readonly totalChangesCount: number;
  readonly hasMoreCommits: boolean;
  readonly nextCommitSkip: number;
  readonly dagCursor: DagLayoutCursor | null;
}

export class GetWorkspaceSnapshotUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly workspaceStore: WorkspaceStorePort,
    private readonly dagLayoutService: DagLayoutService = new DagLayoutService(),
  ) {}

  async execute(
    rawRepoPath: string,
    filter?: CommitFilter,
  ): Promise<Result<WorkspaceSnapshot, AppError>> {
    const repoPathResult = RepoPath.create(rawRepoPath);
    if (isErr(repoPathResult)) {
      return repoPathResult;
    }

    const repoPath = repoPathResult.value.value;

    const validRes = await this.gitRepository.isValidRepository(repoPath);
    if (isErr(validRes)) {
      return validRes;
    }

    const limit = Math.max(1, Math.min(5000, filter?.limit ?? DEFAULT_COMMIT_LOG_PAGE_SIZE));
    const skip = Math.max(0, filter?.skip ?? 0);
    const probeFilter: CommitFilter = {
      ...filter,
      skip,
      limit: limit + 1,
    };

    const [infoRes, branchesRes, tagsRes, logRes, changesRes, shelfRes, persistedChangelists] =
      await Promise.all([
        this.gitRepository.getRepositoryInfo(repoPath),
        this.gitRepository.getBranches(repoPath),
        this.gitRepository.getTags(repoPath),
        this.gitRepository.getCommitLog(repoPath, probeFilter),
        this.gitRepository.getWorkingTreeChanges(repoPath),
        this.gitRepository.getShelfEntries(repoPath),
        this.workspaceStore.getChangelistState(repoPath),
      ]);

    if (isErr(infoRes)) return infoRes;
    if (isErr(branchesRes)) return branchesRes;
    if (isErr(tagsRes)) return tagsRes;
    if (isErr(logRes)) return logRes;
    if (isErr(changesRes)) return changesRes;
    if (isErr(shelfRes)) return shelfRes;

    const rawCommits = logRes.value;
    const hasMoreCommits = rawCommits.length > limit;
    const pageCommits = hasMoreCommits ? rawCommits.slice(0, limit) : rawCommits;
    const isTextOrAuthorFiltered = Boolean(filter?.query?.trim() || filter?.author?.trim());

    const dag = this.dagLayoutService.computePage(pageCommits, {
      cursor: null,
      hasMore: hasMoreCommits,
      restrictToKnownHashes: isTextOrAuthorFiltered || !hasMoreCommits,
    });
    const changelistManager = ChangelistManager.restore(persistedChangelists);
    changelistManager.reconcileWithWorkingTree(changesRes.value);
    await this.workspaceStore.saveChangelistState(repoPath, changelistManager.serialize());

    return ok({
      repository: infoRes.value,
      branches: branchesRes.value,
      tags: tagsRes.value,
      commitGraph: dag.rows,
      maxGraphLanes: dag.maxLanes,
      changelists: changelistManager.list(),
      shelfEntries: shelfRes.value,
      totalChangesCount: changesRes.value.length,
      hasMoreCommits,
      nextCommitSkip: skip + pageCommits.length,
      dagCursor: dag.cursor,
    });
  }
}
