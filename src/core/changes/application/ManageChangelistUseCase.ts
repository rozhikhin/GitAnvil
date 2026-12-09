import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import type { WorkspaceStorePort } from '@core/repository/domain/ports/WorkspaceStorePort';
import type { AppError } from '@shared/kernel/errors';
import { isErr, ok, type Result } from '@shared/kernel/result';
import { ChangelistManager, type Changelist } from '../domain/aggregates/ChangelistManager';

export class ManageChangelistUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly workspaceStore: WorkspaceStorePort,
  ) {}

  async createChangelist(repoPath: string, name: string): Promise<Result<Changelist[], AppError>> {
    return this.mutate(repoPath, (manager) => {
      const res = manager.createChangelist(name);
      return isErr(res) ? res : ok(undefined);
    });
  }

  async moveFile(
    repoPath: string,
    filePath: string,
    targetChangelistId: string,
  ): Promise<Result<Changelist[], AppError>> {
    return this.mutate(repoPath, (manager) => manager.moveFile(filePath, targetChangelistId));
  }

  async setActive(repoPath: string, changelistId: string): Promise<Result<Changelist[], AppError>> {
    return this.mutate(repoPath, (manager) => manager.setActive(changelistId));
  }

  async deleteChangelist(
    repoPath: string,
    changelistId: string,
  ): Promise<Result<Changelist[], AppError>> {
    return this.mutate(repoPath, (manager) => manager.deleteChangelist(changelistId));
  }

  private async mutate(
    repoPath: string,
    operation: (manager: ChangelistManager) => Result<void, AppError>,
  ): Promise<Result<Changelist[], AppError>> {
    const [changesRes, persisted] = await Promise.all([
      this.gitRepository.getWorkingTreeChanges(repoPath),
      this.workspaceStore.getChangelistState(repoPath),
    ]);

    if (isErr(changesRes)) {
      return changesRes;
    }

    const manager = ChangelistManager.restore(persisted);
    manager.reconcileWithWorkingTree(changesRes.value);

    const opRes = operation(manager);
    if (isErr(opRes)) {
      return opRes;
    }

    await this.workspaceStore.saveChangelistState(repoPath, manager.serialize());
    return ok(manager.list());
  }
}
