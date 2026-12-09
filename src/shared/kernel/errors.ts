export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'REPOSITORY_NOT_FOUND'
  | 'NOT_A_GIT_REPOSITORY'
  | 'GIT_COMMAND_ERROR'
  | 'DIRTY_WORKING_TREE'
  | 'BRANCH_NOT_MERGED'
  | 'CONFLICT_ERROR'
  | 'AUTH_ERROR'
  | 'NON_FAST_FORWARD'
  | 'REMOTE_NOT_CONFIGURED'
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

export function authError(message: string, details?: string): AppError {
  return details !== undefined
    ? { code: 'AUTH_ERROR', message, details }
    : { code: 'AUTH_ERROR', message };
}

export function nonFastForwardError(message: string, details?: string): AppError {
  return details !== undefined
    ? { code: 'NON_FAST_FORWARD', message, details }
    : { code: 'NON_FAST_FORWARD', message };
}

export function remoteNotConfiguredError(message: string, details?: string): AppError {
  return details !== undefined
    ? { code: 'REMOTE_NOT_CONFIGURED', message, details }
    : { code: 'REMOTE_NOT_CONFIGURED', message };
}

export function unexpectedError(cause: unknown): AppError {
  const message = cause instanceof Error ? cause.message : String(cause);
  return {
    code: 'UNEXPECTED_ERROR',
    message,
  };
}
