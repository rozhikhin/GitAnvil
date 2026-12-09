import { CommitHash } from '@core/history/domain/value-objects/CommitHash';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, type Result } from '@shared/kernel/result';
import { BranchRef } from '../domain/value-objects/BranchRef';
import { executeAndRefreshSnapshot, type BranchOperationOutput } from './BranchOperationOutput';

export interface CreateBranchUseCaseInput {
  readonly repoPath: string;
  readonly name: string;
  readonly startPoint?: string;
  readonly checkout: boolean;
}

/**
 * Validates and creates a new local branch from HEAD or an explicit startPoint.
 */
export class CreateBranchUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async execute(input: CreateBranchUseCaseInput): Promise<Result<BranchOperationOutput, AppError>> {
    const nameRes = BranchRef.create(input.name);
    if (isErr(nameRes)) {
      return nameRes;
    }

    let validatedStartPoint: string | undefined;
    if (input.startPoint !== undefined && input.startPoint.trim().length > 0) {
      const trimmedStart = input.startPoint.trim();
      const asHash = CommitHash.create(trimmedStart);
      if (!isErr(asHash)) {
        validatedStartPoint = asHash.value.value;
      } else {
        const asRef = BranchRef.create(trimmedStart);
        if (isErr(asRef)) {
          return err(validationError(`Invalid branch start point: ${input.startPoint}`));
        }
        validatedStartPoint = asRef.value.value;
      }
    }

    const branchesRes = await this.gitRepository.getBranches(input.repoPath);
    if (isErr(branchesRes)) {
      return branchesRes;
    }

    const exists = branchesRes.value.some(
      (b) => b.kind === 'local' && b.name === nameRes.value.value,
    );
    if (exists) {
      return err(validationError(`Local branch '${nameRes.value.value}' already exists`));
    }

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.createBranch(input.repoPath, {
          name: nameRes.value.value,
          ...(validatedStartPoint !== undefined ? { startPoint: validatedStartPoint } : {}),
          checkout: input.checkout,
        }),
      this.getWorkspaceSnapshot,
    );
  }
}
