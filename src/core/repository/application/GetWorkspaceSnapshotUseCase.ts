import type { Branch } from '@core/branches/domain/entities/Branch';
import type { ShelfEntry } from '@core/branches/domain/entities/ShelfEntry';
import type { Tag } from '@core/branches/domain/entities/Tag';
import {
  ChangelistManager,
  type Changelist,
} from '@core/changes/domain/aggregates/ChangelistManager';
import type { CommitFilter } from '@core/history/domain/entities/Commit';
import {
  DagLayoutService,
  type CommitGraphRow,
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

    const [infoRes, branchesRes, tagsRes, logRes, changesRes, shelfRes, persistedChangelists] =
      await Promise.all([
        this.gitRepository.getRepositoryInfo(repoPath),
        this.gitRepository.getBranches(repoPath),
        this.gitRepository.getTags(repoPath),
        this.gitRepository.getCommitLog(repoPath, filter),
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

    const dag = this.dagLayoutService.compute(logRes.value);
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
    });
  }
}
