import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, type Result } from '@shared/kernel/result';
import { BranchRef } from '../domain/value-objects/BranchRef';
import { executeAndRefreshSnapshot, type BranchOperationOutput } from './BranchOperationOutput';

export interface DeleteBranchUseCaseInput {
  readonly repoPath: string;
  readonly name: string;
  readonly force: boolean;
}

/**
 * Deletes a local branch safely (-d) or forcibly (-D), rejecting deletion of the active HEAD branch.
 */
export class DeleteBranchUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async execute(input: DeleteBranchUseCaseInput): Promise<Result<BranchOperationOutput, AppError>> {
    const nameRes = BranchRef.create(input.name);
    if (isErr(nameRes)) {
      return nameRes;
    }

    const infoRes = await this.gitRepository.getRepositoryInfo(input.repoPath);
    if (isErr(infoRes)) {
      return infoRes;
    }

    if (!infoRes.value.isDetachedHead && infoRes.value.currentBranch === nameRes.value.value) {
      return err(
        validationError(`Cannot delete the currently checked-out branch '${nameRes.value.value}'`),
      );
    }

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.deleteBranch(input.repoPath, {
          name: nameRes.value.value,
          force: input.force,
        }),
      this.getWorkspaceSnapshot,
    );
  }
}
