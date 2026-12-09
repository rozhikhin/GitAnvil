import type {
  GetWorkspaceSnapshotUseCase,
  WorkspaceSnapshot,
} from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type { GitRepositoryPort } from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, ok, type Result } from '@shared/kernel/result';
import { CommitMessage } from '../domain/value-objects/CommitMessage';

export interface CreateCommitInput {
  readonly repoPath: string;
  readonly message: string;
  readonly paths: readonly string[];
  readonly amend?: boolean;
}

export interface CreateCommitOutput {
  readonly commitHash: string;
  readonly snapshot: WorkspaceSnapshot;
}

export class CreateCommitUseCase {
  constructor(
    private readonly gitRepository: GitRepositoryPort,
    private readonly getWorkspaceSnapshot: GetWorkspaceSnapshotUseCase,
  ) {}

  async execute(input: CreateCommitInput): Promise<Result<CreateCommitOutput, AppError>> {
    const messageResult = CommitMessage.create(input.message);
    if (isErr(messageResult)) {
      return messageResult;
    }

    const cleanPaths = input.paths.map((p) => p.trim()).filter((p) => p.length > 0);
    if (cleanPaths.length === 0 && !input.amend) {
      return err(validationError('Select at least one file to commit'));
    }

    const commitRes = await this.gitRepository.commitChanges(input.repoPath, {
      message: messageResult.value.raw,
      paths: cleanPaths,
      amend: input.amend ?? false,
    });
    if (isErr(commitRes)) {
      return commitRes;
    }

    const snapshotRes = await this.getWorkspaceSnapshot.execute(input.repoPath);
    if (isErr(snapshotRes)) {
      return snapshotRes;
    }

    return ok({
      commitHash: commitRes.value,
      snapshot: snapshotRes.value,
    });
  }
}
