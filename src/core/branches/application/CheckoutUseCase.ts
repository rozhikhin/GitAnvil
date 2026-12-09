import { CommitHash } from '@core/history/domain/value-objects/CommitHash';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type {
  CheckoutKind,
  GitRepositoryPort,
} from '@core/repository/domain/ports/GitRepositoryPort';
import type { AppError } from '@shared/kernel/errors';
import { isErr, type Result } from '@shared/kernel/result';
import { BranchRef } from '../domain/value-objects/BranchRef';
import { executeAndRefreshSnapshot, type BranchOperationOutput } from './BranchOperationOutput';

export interface CheckoutUseCaseInput {
  readonly repoPath: string;
  readonly target: string;
  readonly kind?: CheckoutKind;
}

/**
 * Checks out a local branch, remote tracking branch, or commit (detached HEAD).
 */
export class CheckoutUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async execute(input: CheckoutUseCaseInput): Promise<Result<BranchOperationOutput, AppError>> {
    const trimmedTarget = input.target.trim();
    if (input.kind === 'commit') {
      const hashRes = CommitHash.create(trimmedTarget);
      if (isErr(hashRes)) return hashRes;
      return executeAndRefreshSnapshot(
        input.repoPath,
        () =>
          this.gitRepository.checkout(input.repoPath, {
            target: hashRes.value.value,
            kind: 'commit',
          }),
        this.getWorkspaceSnapshot,
      );
    }

    const refRes = BranchRef.create(trimmedTarget);
    if (isErr(refRes)) return refRes;

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.checkout(input.repoPath, {
          target: refRes.value.value,
          ...(input.kind !== undefined ? { kind: input.kind } : {}),
        }),
      this.getWorkspaceSnapshot,
    );
  }
}
