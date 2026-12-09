import type {
  GetWorkspaceSnapshotUseCase,
  WorkspaceSnapshot,
} from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { BranchOperationOutcome } from '@core/repository/domain/ports/GitRepositoryPort';
import type { AppError } from '@shared/kernel/errors';
import { isErr, ok, type Result } from '@shared/kernel/result';

export interface BranchOperationOutput {
  readonly summary: string;
  readonly snapshot: WorkspaceSnapshot;
}

/**
 * Executes a branch/history port operation and returns the refreshed workspace snapshot.
 */
export async function executeAndRefreshSnapshot(
  repoPath: string,
  operation: () => Promise<Result<BranchOperationOutcome, AppError>>,
  getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
): Promise<Result<BranchOperationOutput, AppError>> {
  const outcomeRes = await operation();
  if (isErr(outcomeRes)) {
    return outcomeRes;
  }

  const snapshotRes = await getWorkspaceSnapshot.execute(repoPath);
  if (isErr(snapshotRes)) {
    return snapshotRes;
  }

  return ok({
    summary: outcomeRes.value.summary,
    snapshot: snapshotRes.value,
  });
}
