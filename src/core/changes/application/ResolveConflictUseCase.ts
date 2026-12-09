import {
  executeAndRefreshSnapshot,
  type BranchOperationOutput,
} from '@core/branches/application/BranchOperationOutput';
import type { ConflictResolutionMode } from '@core/changes/domain/entities/ConflictFile';
import { hasUnresolvedConflictMarkers } from '@core/changes/domain/services/ConflictParserService';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, type Result } from '@shared/kernel/result';

export interface ResolveConflictUseCaseInput {
  readonly repoPath: string;
  readonly filePath: string;
  readonly resolutionMode: ConflictResolutionMode;
  readonly resolvedContent?: string;
  readonly allowConflictMarkers?: boolean;
}

/**
 * Validates conflict resolution payload, applies resolution via GitRepositoryPort, and refreshes snapshot.
 */
export class ResolveConflictUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async execute(
    input: ResolveConflictUseCaseInput,
  ): Promise<Result<BranchOperationOutput, AppError>> {
    const trimmed = input.filePath.trim();
    if (!trimmed) {
      return err(validationError('Conflicted file path must not be empty'));
    }
    if (trimmed.startsWith('-')) {
      return err(validationError('Conflicted file path must not start with "-"'));
    }

    if (input.resolutionMode === 'content') {
      if (input.resolvedContent === undefined) {
        return err(validationError('Resolved content is required when resolutionMode is content'));
      }
      if (!input.allowConflictMarkers && hasUnresolvedConflictMarkers(input.resolvedContent)) {
        return err(
          validationError(
            'Unresolved conflict markers (<<<<<<<, =======, >>>>>>>) remain in the result',
          ),
        );
      }
    }

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.resolveConflict(input.repoPath, {
          filePath: trimmed,
          resolutionMode: input.resolutionMode,
          ...(input.resolvedContent !== undefined
            ? { resolvedContent: input.resolvedContent }
            : {}),
        }),
      this.getWorkspaceSnapshot,
    );
  }
}
