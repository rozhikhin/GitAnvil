import { CommitHash } from '@core/history/domain/value-objects/CommitHash';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { ActiveGitOperation } from '@core/repository/domain/entities/RepositoryInfo';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { conflictError, validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, type Result } from '@shared/kernel/result';
import { BranchRef } from '../domain/value-objects/BranchRef';
import { executeAndRefreshSnapshot, type BranchOperationOutput } from './BranchOperationOutput';

export interface MergeBranchUseCaseInput {
  readonly repoPath: string;
  readonly sourceBranch: string;
  readonly noFastForward?: boolean;
}

export interface RebaseBranchUseCaseInput {
  readonly repoPath: string;
  readonly ontoBranch: string;
}

export interface CherryPickUseCaseInput {
  readonly repoPath: string;
  readonly commitHash: string;
}

export interface AbortOperationUseCaseInput {
  readonly repoPath: string;
  readonly operation: ActiveGitOperation;
}

export interface ContinueOperationUseCaseInput {
  readonly repoPath: string;
  readonly operation: ActiveGitOperation;
}

export interface SkipOperationUseCaseInput {
  readonly repoPath: string;
  readonly operation: ActiveGitOperation;
}

/**
 * Coordinates branch integration operations (merge, rebase, cherry-pick, and abort).
 */
export class IntegrateBranchUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async merge(input: MergeBranchUseCaseInput): Promise<Result<BranchOperationOutput, AppError>> {
    const sourceRes = BranchRef.create(input.sourceBranch);
    if (isErr(sourceRes)) return sourceRes;

    const infoRes = await this.gitRepository.getRepositoryInfo(input.repoPath);
    if (isErr(infoRes)) return infoRes;

    if (!infoRes.value.isDetachedHead && infoRes.value.currentBranch === sourceRes.value.value) {
      return err(validationError(`Cannot merge branch '${sourceRes.value.value}' into itself`));
    }

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.mergeBranch(input.repoPath, {
          sourceBranch: sourceRes.value.value,
          ...(input.noFastForward !== undefined ? { noFastForward: input.noFastForward } : {}),
        }),
      this.getWorkspaceSnapshot,
    );
  }

  async rebase(input: RebaseBranchUseCaseInput): Promise<Result<BranchOperationOutput, AppError>> {
    const ontoRes = BranchRef.create(input.ontoBranch);
    if (isErr(ontoRes)) return ontoRes;

    const infoRes = await this.gitRepository.getRepositoryInfo(input.repoPath);
    if (isErr(infoRes)) return infoRes;

    if (infoRes.value.isDetachedHead || !infoRes.value.currentBranch) {
      return err(validationError('Cannot rebase while HEAD is detached'));
    }

    if (infoRes.value.currentBranch === ontoRes.value.value) {
      return err(validationError(`Branch '${ontoRes.value.value}' cannot be rebased onto itself`));
    }

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.rebaseBranch(input.repoPath, {
          ontoBranch: ontoRes.value.value,
        }),
      this.getWorkspaceSnapshot,
    );
  }

  async cherryPick(
    input: CherryPickUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const hashRes = CommitHash.create(input.commitHash);
    if (isErr(hashRes)) return hashRes;

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.cherryPickCommit(input.repoPath, {
          commitHash: hashRes.value.value,
        }),
      this.getWorkspaceSnapshot,
    );
  }

  async abortOperation(
    input: AbortOperationUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    return executeAndRefreshSnapshot(
      input.repoPath,
      () => this.gitRepository.abortOperation(input.repoPath, input.operation),
      this.getWorkspaceSnapshot,
    );
  }

  async continueOperation(
    input: ContinueOperationUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const changesRes = await this.gitRepository.getWorkingTreeChanges(input.repoPath);
    if (isErr(changesRes)) return changesRes;

    const remainingConflicts = changesRes.value.filter((f) => f.status === 'conflicted');
    if (remainingConflicts.length > 0) {
      return err(
        conflictError(
          `Cannot continue ${input.operation}: ${remainingConflicts.length} conflicted file(s) remain`,
          `Conflicted files: ${remainingConflicts.map((f) => f.path).join(', ')}`,
        ),
      );
    }

    return executeAndRefreshSnapshot(
      input.repoPath,
      () => this.gitRepository.continueOperation(input.repoPath, input.operation),
      this.getWorkspaceSnapshot,
    );
  }

  async skipOperation(
    input: SkipOperationUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    if (input.operation === 'merge') {
      return err(validationError('Skip is only supported for rebase and cherry-pick operations'));
    }

    return executeAndRefreshSnapshot(
      input.repoPath,
      () => this.gitRepository.skipOperation(input.repoPath, input.operation),
      this.getWorkspaceSnapshot,
    );
  }
}
