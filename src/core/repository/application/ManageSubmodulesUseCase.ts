import {
  executeAndRefreshSnapshot,
  type BranchOperationOutput,
} from '@core/branches/application/BranchOperationOutput';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { SubmoduleInfo } from '@core/repository/domain/entities/SubmoduleInfo';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { RepoPath } from '@core/repository/domain/value-objects/RepoPath';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, ok, type Result } from '@shared/kernel/result';

export interface InitSubmoduleUseCaseInput {
  readonly repoPath: string;
  readonly path?: string;
}

export interface UpdateSubmoduleUseCaseInput {
  readonly repoPath: string;
  readonly path?: string;
  readonly init?: boolean;
  readonly recursive?: boolean;
}

function validateRelativeSubmodulePath(
  rawPath: string | undefined,
): Result<string | undefined, AppError> {
  if (rawPath === undefined) {
    return ok(undefined);
  }
  const trimmed = rawPath.trim();
  if (trimmed.length === 0) {
    return err(validationError('Submodule path must not be empty'));
  }
  if (trimmed.includes('\0')) {
    return err(validationError('Submodule path contains invalid null byte'));
  }
  if (trimmed.startsWith('-')) {
    return err(validationError('Submodule path must not start with "-"'));
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('\\') || /^[A-Za-z]:/.test(trimmed)) {
    return err(validationError('Submodule path must be relative to the repository root'));
  }
  const normalized = trimmed.replace(/\\/g, '/').replace(/\/+$/, '');
  const segments = normalized.split('/').filter(Boolean);
  if (segments.length === 0 || segments.some((s) => s === '..' || s === '.')) {
    return err(validationError(`Submodule path escapes repository containment: ${rawPath}`));
  }
  return ok(segments.join('/'));
}

/**
 * Lists, initializes, and updates Git submodules with relative path validation.
 */
export class ManageSubmodulesUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async list(repoPath: string): Promise<Result<SubmoduleInfo[], AppError>> {
    const repoRes = RepoPath.create(repoPath);
    if (isErr(repoRes)) {
      return repoRes;
    }
    return this.gitRepository.listSubmodules(repoRes.value.value);
  }

  async init(input: InitSubmoduleUseCaseInput): Promise<Result<BranchOperationOutput, AppError>> {
    const repoRes = RepoPath.create(input.repoPath);
    if (isErr(repoRes)) {
      return repoRes;
    }
    const pathRes = validateRelativeSubmodulePath(input.path);
    if (isErr(pathRes)) {
      return pathRes;
    }

    const validatedPath = pathRes.value;
    return executeAndRefreshSnapshot(
      repoRes.value.value,
      () =>
        this.gitRepository.initSubmodule(
          repoRes.value.value,
          validatedPath !== undefined ? { path: validatedPath } : {},
        ),
      this.getWorkspaceSnapshot,
    );
  }

  async update(
    input: UpdateSubmoduleUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const repoRes = RepoPath.create(input.repoPath);
    if (isErr(repoRes)) {
      return repoRes;
    }
    const pathRes = validateRelativeSubmodulePath(input.path);
    if (isErr(pathRes)) {
      return pathRes;
    }

    const validatedPath = pathRes.value;
    return executeAndRefreshSnapshot(
      repoRes.value.value,
      () =>
        this.gitRepository.updateSubmodule(repoRes.value.value, {
          ...(validatedPath !== undefined ? { path: validatedPath } : {}),
          init: input.init ?? false,
          recursive: input.recursive ?? false,
        }),
      this.getWorkspaceSnapshot,
    );
  }
}
