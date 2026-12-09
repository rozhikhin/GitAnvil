export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'REPOSITORY_NOT_FOUND'
  | 'NOT_A_GIT_REPOSITORY'
  | 'GIT_COMMAND_ERROR'
  | 'DIRTY_WORKING_TREE'
  | 'BRANCH_NOT_MERGED'
  | 'CONFLICT_ERROR'
  | 'UNEXPECTED_ERROR';

export interface AppError {
  readonly code: AppErrorCode;
  readonly message: string;
  readonly details?: string;
}

export function validationError(message: string, details?: string): AppError {
  return details !== undefined
    ? { code: 'VALIDATION_ERROR', message, details }
    : { code: 'VALIDATION_ERROR', message };
}

export function repositoryNotFoundError(repoPath: string): AppError {
  return {
    code: 'REPOSITORY_NOT_FOUND',
    message: `Repository path does not exist: ${repoPath}`,
    details: repoPath,
  };
}

export function notAGitRepositoryError(repoPath: string): AppError {
  return {
    code: 'NOT_A_GIT_REPOSITORY',
    message: `Directory is not a Git repository: ${repoPath}`,
    details: repoPath,
  };
}

export function gitCommandError(message: string, details?: string): AppError {
  return details !== undefined
    ? { code: 'GIT_COMMAND_ERROR', message, details }
    : { code: 'GIT_COMMAND_ERROR', message };
}

export function dirtyWorkingTreeError(message: string, details?: string): AppError {
  return details !== undefined
    ? { code: 'DIRTY_WORKING_TREE', message, details }
    : { code: 'DIRTY_WORKING_TREE', message };
}

export function branchNotMergedError(branchName: string, details?: string): AppError {
  const message = `Branch '${branchName}' is not fully merged`;
  return details !== undefined
    ? { code: 'BRANCH_NOT_MERGED', message, details }
    : { code: 'BRANCH_NOT_MERGED', message };
}

export function conflictError(message: string, details?: string): AppError {
  return details !== undefined
    ? { code: 'CONFLICT_ERROR', message, details }
    : { code: 'CONFLICT_ERROR', message };
}

export function unexpectedError(cause: unknown): AppError {
  const message = cause instanceof Error ? cause.message : String(cause);
  return {
    code: 'UNEXPECTED_ERROR',
    message,
  };
}
