import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, ok, isErr, type Result } from '@shared/kernel/result';
import { executeAndRefreshSnapshot, type BranchOperationOutput } from './BranchOperationOutput';

export interface CreateShelfUseCaseInput {
  readonly repoPath: string;
  readonly name: string;
  readonly paths?: readonly string[];
  readonly includeUntracked: boolean;
}

export interface ApplyShelfUseCaseInput {
  readonly repoPath: string;
  readonly shelfId: string;
  readonly pop: boolean;
}

export interface DropShelfUseCaseInput {
  readonly repoPath: string;
  readonly shelfId: string;
}

function validateShelfId(raw: string): Result<string, AppError> {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('-') || /\s/.test(trimmed)) {
    return err(validationError(`Invalid shelf identifier: ${raw}`));
  }
  return ok(trimmed);
}

/**
 * Manages Shelf / Git Stash creation, application/popping, and removal.
 */
export class ManageShelfUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async createShelf(
    input: CreateShelfUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      return err(validationError('Shelf name must not be empty'));
    }

    const cleanPaths = input.paths?.map((p) => p.trim()).filter((p) => p.length > 0);

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.createShelf(input.repoPath, {
          name: trimmedName,
          ...(cleanPaths && cleanPaths.length > 0 ? { paths: cleanPaths } : {}),
          includeUntracked: input.includeUntracked,
        }),
      this.getWorkspaceSnapshot,
    );
  }

  async applyShelf(
    input: ApplyShelfUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const idRes = validateShelfId(input.shelfId);
    if (isErr(idRes)) return idRes;

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.applyShelf(input.repoPath, {
          shelfId: idRes.value,
          pop: input.pop,
        }),
      this.getWorkspaceSnapshot,
    );
  }

  async dropShelf(input: DropShelfUseCaseInput): Promise<Result<BranchOperationOutput, AppError>> {
    const idRes = validateShelfId(input.shelfId);
    if (isErr(idRes)) return idRes;

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.dropShelf(input.repoPath, {
          shelfId: idRes.value,
        }),
      this.getWorkspaceSnapshot,
    );
  }
}
