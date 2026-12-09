import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { RepositoryInfo } from '@core/repository/domain/entities/RepositoryInfo';
import type {
  GitRepositoryPort,
  PullStrategy,
  RemoteProgressCallback,
} from '@core/repository/domain/ports/GitRepositoryPort';
import { remoteNotConfiguredError, validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, ok, type Result } from '@shared/kernel/result';
import { BranchRef } from '../domain/value-objects/BranchRef';
import { executeAndRefreshSnapshot, type BranchOperationOutput } from './BranchOperationOutput';

export interface FetchUseCaseInput {
  readonly repoPath: string;
  readonly remote?: string;
  readonly prune: boolean;
}

export interface PullUseCaseInput {
  readonly repoPath: string;
  readonly remote?: string;
  readonly branch?: string;
  readonly strategy: PullStrategy;
}

export interface PushUseCaseInput {
  readonly repoPath: string;
  readonly remote?: string;
  readonly branch?: string;
  readonly setUpstream?: boolean;
  readonly forceWithLease?: boolean;
}

/**
 * Coordinates remote synchronization workflows (fetch, pull, push) with validation and progress reporting.
 */
export class RemoteSyncUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async fetch(
    input: FetchUseCaseInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const validatedRemote = this.validateOptionalRef(input.remote);
    if (isErr(validatedRemote)) return validatedRemote;

    const infoRes = await this.requireConfiguredRemote(input.repoPath, validatedRemote.value);
    if (isErr(infoRes)) return infoRes;

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.fetch(
          input.repoPath,
          {
            ...(validatedRemote.value !== undefined ? { remote: validatedRemote.value } : {}),
            prune: input.prune,
          },
          onProgress,
        ),
      this.getWorkspaceSnapshot,
    );
  }

  async pull(
    input: PullUseCaseInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const validatedRefs = this.validateRemoteAndBranch(input.remote, input.branch);
    if (isErr(validatedRefs)) return validatedRefs;

    const infoRes = await this.requireConfiguredRemote(input.repoPath, validatedRefs.value.remote);
    if (isErr(infoRes)) return infoRes;

    if (
      !validatedRefs.value.branch &&
      (infoRes.value.isDetachedHead || !infoRes.value.currentBranch)
    ) {
      return err(validationError('Cannot pull while HEAD is detached without an explicit branch'));
    }

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.pull(
          input.repoPath,
          {
            ...(validatedRefs.value.remote !== undefined
              ? { remote: validatedRefs.value.remote }
              : {}),
            ...(validatedRefs.value.branch !== undefined
              ? { branch: validatedRefs.value.branch }
              : {}),
            strategy: input.strategy,
          },
          onProgress,
        ),
      this.getWorkspaceSnapshot,
    );
  }

  async push(
    input: PushUseCaseInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const validatedRefs = this.validateRemoteAndBranch(input.remote, input.branch);
    if (isErr(validatedRefs)) return validatedRefs;

    const infoRes = await this.requireConfiguredRemote(input.repoPath, validatedRefs.value.remote);
    if (isErr(infoRes)) return infoRes;

    if (
      !validatedRefs.value.branch &&
      (infoRes.value.isDetachedHead || !infoRes.value.currentBranch)
    ) {
      return err(validationError('Cannot push while HEAD is detached without an explicit branch'));
    }

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.push(
          input.repoPath,
          {
            ...(validatedRefs.value.remote !== undefined
              ? { remote: validatedRefs.value.remote }
              : {}),
            ...(validatedRefs.value.branch !== undefined
              ? { branch: validatedRefs.value.branch }
              : {}),
            ...(input.setUpstream !== undefined ? { setUpstream: input.setUpstream } : {}),
            ...(input.forceWithLease !== undefined ? { forceWithLease: input.forceWithLease } : {}),
          },
          onProgress,
        ),
      this.getWorkspaceSnapshot,
    );
  }

  private validateOptionalRef(raw?: string): Result<string | undefined, AppError> {
    if (raw === undefined || raw.trim().length === 0) {
      return ok(undefined);
    }
    const refRes = BranchRef.create(raw);
    if (isErr(refRes)) return refRes;
    return ok(refRes.value.value);
  }

  private validateRemoteAndBranch(
    rawRemote?: string,
    rawBranch?: string,
  ): Result<{ remote: string | undefined; branch: string | undefined }, AppError> {
    const remoteRes = this.validateOptionalRef(rawRemote);
    if (isErr(remoteRes)) return remoteRes;
    const branchRes = this.validateOptionalRef(rawBranch);
    if (isErr(branchRes)) return branchRes;
    return ok({ remote: remoteRes.value, branch: branchRes.value });
  }

  private async requireConfiguredRemote(
    repoPath: string,
    explicitRemote?: string,
  ): Promise<Result<RepositoryInfo, AppError>> {
    const infoRes = await this.gitRepository.getRepositoryInfo(repoPath);
    if (isErr(infoRes)) return infoRes;

    if (!explicitRemote && infoRes.value.remotes && infoRes.value.remotes.length === 0) {
      return err(
        remoteNotConfiguredError(
          'No Git remote configured for this repository',
          'Add a remote (for example, origin) before syncing.',
        ),
      );
    }

    return infoRes;
  }
}
