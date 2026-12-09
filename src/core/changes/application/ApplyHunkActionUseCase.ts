import {
  executeAndRefreshSnapshot,
  type BranchOperationOutput,
} from '@core/branches/application/BranchOperationOutput';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { DiffScope, GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, type Result } from '@shared/kernel/result';
import { buildHunkPatch, type PatchDirection } from '../domain/services/PatchBuilderService';

export type HunkAction = 'stage' | 'unstage' | 'revert';

export interface ApplyHunkActionInput {
  readonly repoPath: string;
  readonly filePath: string;
  readonly hunkIndex: number;
  readonly action: HunkAction;
  readonly selectedLineIndices?: readonly number[];
}

/**
 * Applies hunk-level or line-level stage, unstage, and revert actions without temp files.
 */
export class ApplyHunkActionUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async execute(input: ApplyHunkActionInput): Promise<Result<BranchOperationOutput, AppError>> {
    const trimmedPath = input.filePath.trim();
    if (!trimmedPath) {
      return err(validationError('File path is required'));
    }

    const diffScope: DiffScope = input.action === 'unstage' ? 'staged' : 'unstaged';
    const diffRes = await this.gitRepository.getFileDiff(input.repoPath, trimmedPath, {
      scope: diffScope,
    });
    if (isErr(diffRes)) return diffRes;

    const direction: PatchDirection = input.action === 'stage' ? 'forward' : 'reverse';
    const patchRes = buildHunkPatch(
      diffRes.value,
      input.hunkIndex,
      direction,
      input.selectedLineIndices,
    );
    if (isErr(patchRes)) return patchRes;

    return executeAndRefreshSnapshot(
      input.repoPath,
      () =>
        this.gitRepository.applyPatch(input.repoPath, {
          filePath: trimmedPath,
          patch: patchRes.value,
          cached: input.action !== 'revert',
          reverse: input.action !== 'stage',
        }),
      this.getWorkspaceSnapshot,
    );
  }
}
