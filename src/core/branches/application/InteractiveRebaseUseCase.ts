import type {
  InteractiveRebasePlan,
  InteractiveRebaseStepInput,
} from '@core/branches/domain/entities/InteractiveRebase';
import {
  buildRebaseMessageQueue,
  serializeRebaseTodo,
  validateInteractiveRebasePlan,
} from '@core/branches/domain/services/InteractiveRebaseService';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, type Result } from '@shared/kernel/result';
import { executeAndRefreshSnapshot, type BranchOperationOutput } from './BranchOperationOutput';

export interface GetInteractiveRebasePlanInput {
  readonly repoPath: string;
  readonly baseCommit: string | null;
}

export interface ExecuteInteractiveRebaseUseCaseInput {
  readonly repoPath: string;
  readonly baseCommit: string | null;
  readonly entries: readonly InteractiveRebaseStepInput[];
}

function validateBaseCommit(baseCommit: string | null): Result<string | null, AppError> {
  if (baseCommit === null) return { ok: true, value: null };
  const trimmed = baseCommit.trim();
  if (!trimmed) {
    return err(validationError('Base commit reference must not be empty'));
  }
  if (trimmed.startsWith('-')) {
    return err(validationError('Base commit reference must not start with "-"'));
  }
  return { ok: true, value: trimmed };
}

/**
 * Loads interactive rebase commit plans and executes validated rebase sequences.
 */
export class InteractiveRebaseUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async getPlan(
    input: GetInteractiveRebasePlanInput,
  ): Promise<Result<InteractiveRebasePlan, AppError>> {
    const baseRes = validateBaseCommit(input.baseCommit);
    if (isErr(baseRes)) return baseRes;

    return this.gitRepository.getInteractiveRebasePlan(input.repoPath, baseRes.value);
  }

  async execute(
    input: ExecuteInteractiveRebaseUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const baseRes = validateBaseCommit(input.baseCommit);
    if (isErr(baseRes)) return baseRes;

    const validRes = validateInteractiveRebasePlan(input.entries);
    if (isErr(validRes)) return validRes;

    const todoContent = serializeRebaseTodo(input.entries);
    const messageQueue = buildRebaseMessageQueue(input.entries);

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.executeInteractiveRebase(input.repoPath, {
          baseCommit: baseRes.value,
          entries: input.entries,
          todoContent,
          messageQueue,
        }),
      this.getWorkspaceSnapshot,
    );
  }
}
