import {
  executeAndRefreshSnapshot,
  type BranchOperationOutput,
} from '@core/branches/application/BranchOperationOutput';
import { BranchRef } from '@core/branches/domain/value-objects/BranchRef';
import { CommitHash } from '@core/history/domain/value-objects/CommitHash';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { WorktreeInfo } from '@core/repository/domain/entities/WorktreeInfo';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { RepoPath } from '@core/repository/domain/value-objects/RepoPath';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, ok, type Result } from '@shared/kernel/result';

export interface AddWorktreeUseCaseInput {
  readonly repoPath: string;
  readonly path: string;
  readonly branch?: string;
  readonly newBranch?: string;
  readonly detach?: boolean;
}

export interface RemoveWorktreeUseCaseInput {
  readonly repoPath: string;
  readonly worktreePath: string;
  readonly force?: boolean;
}

function normalizeComparablePath(rawPath: string): string {
  const slashed = rawPath.replace(/\\/g, '/');
  const trimmed =
    slashed === '/' || /^[A-Za-z]:\/+$/.test(slashed)
      ? slashed.replace(/\/+$/, '/')
      : slashed.replace(/\/+$/, '');
  return /^[A-Za-z]:/.test(trimmed)
    ? `${trimmed.slice(0, 2).toLowerCase()}${trimmed.slice(2)}`
    : trimmed;
}

function validateTargetRef(rawRef: string): Result<string, AppError> {
  const trimmed = rawRef.trim();
  if (trimmed === 'HEAD') {
    return ok(trimmed);
  }
  const asHash = CommitHash.create(trimmed);
  if (!isErr(asHash)) {
    return ok(asHash.value.value);
  }
  const asBranch = BranchRef.create(trimmed);
  if (!isErr(asBranch)) {
    return ok(asBranch.value.value);
  }
  return err(validationError(`Invalid worktree target ref: ${rawRef}`));
}

/**
 * Lists, creates, and removes Git worktrees while protecting the active worktree.
 */
export class ManageWorktreesUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async list(repoPath: string): Promise<Result<WorktreeInfo[], AppError>> {
    const repoRes = RepoPath.create(repoPath);
    if (isErr(repoRes)) {
      return repoRes;
    }
    return this.gitRepository.listWorktrees(repoRes.value.value);
  }

  async add(input: AddWorktreeUseCaseInput): Promise<Result<BranchOperationOutput, AppError>> {
    const repoRes = RepoPath.create(input.repoPath);
    if (isErr(repoRes)) {
      return repoRes;
    }

    const targetRes = RepoPath.create(input.path);
    if (isErr(targetRes)) {
      return err(validationError(`Worktree target path is invalid: ${targetRes.error.message}`));
    }
    if (targetRes.value.value.startsWith('-')) {
      return err(validationError('Worktree target path must not start with "-"'));
    }

    if (input.detach && input.newBranch !== undefined && input.newBranch.trim().length > 0) {
      return err(validationError('Cannot combine --detach with a new branch name'));
    }

    let validatedNewBranch: string | undefined;
    if (input.newBranch !== undefined) {
      const branchRes = BranchRef.create(input.newBranch);
      if (isErr(branchRes)) {
        return branchRes;
      }
      validatedNewBranch = branchRes.value.value;
    }

    let validatedBranch: string | undefined;
    if (input.branch !== undefined && input.branch.trim().length > 0) {
      const refRes = validateTargetRef(input.branch);
      if (isErr(refRes)) {
        return refRes;
      }
      validatedBranch = refRes.value;
    }

    return executeAndRefreshSnapshot(
      repoRes.value.value,
      () =>
        this.gitRepository.addWorktree(repoRes.value.value, {
          path: targetRes.value.value,
          ...(validatedBranch !== undefined ? { branch: validatedBranch } : {}),
          ...(validatedNewBranch !== undefined ? { newBranch: validatedNewBranch } : {}),
          ...(input.detach !== undefined ? { detach: input.detach } : {}),
        }),
      this.getWorkspaceSnapshot,
    );
  }

  async remove(
    input: RemoveWorktreeUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const repoRes = RepoPath.create(input.repoPath);
    if (isErr(repoRes)) {
      return repoRes;
    }

    const targetRes = RepoPath.create(input.worktreePath);
    if (isErr(targetRes)) {
      return err(validationError(`Worktree path is invalid: ${targetRes.error.message}`));
    }
    if (targetRes.value.value.startsWith('-')) {
      return err(validationError('Worktree path must not start with "-"'));
    }

    if (
      normalizeComparablePath(targetRes.value.value) ===
      normalizeComparablePath(repoRes.value.value)
    ) {
      return err(validationError('Cannot remove the currently active worktree'));
    }

    return executeAndRefreshSnapshot(
      repoRes.value.value,
      () =>
        this.gitRepository.removeWorktree(repoRes.value.value, {
          worktreePath: targetRes.value.value,
          force: input.force ?? false,
        }),
      this.getWorkspaceSnapshot,
    );
  }
}
