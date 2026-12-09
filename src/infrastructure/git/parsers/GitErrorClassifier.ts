import {
  authError,
  branchNotMergedError,
  conflictError,
  dirtyWorkingTreeError,
  nonFastForwardError,
  remoteNotConfiguredError,
  type AppError,
} from '@shared/kernel/errors';

const DIRTY_PATTERNS = [
  /would be overwritten/i,
  /please commit your changes or stash them/i,
  /you have unstaged changes/i,
  /your index contains uncommitted changes/i,
  /local changes.*would be overwritten/i,
  /cannot (?:pull with )?rebase: you have unstaged changes/i,
  /contains modified or untracked files/i,
];

const CONFLICT_PATTERNS = [
  /CONFLICT \([^)]+\):/i,
  /Automatic merge failed/i,
  /Merge conflict in /i,
  /could not apply [0-9a-f]+/i,
  /fix conflicts and then/i,
  /Resolve all conflicts manually/i,
];

const UNMERGED_PATTERN = /is not fully merged/i;

const AUTH_PATTERNS = [
  /could not read Username/i,
  /Authentication failed/i,
  /Permission denied \(publickey/i,
  /returned error:\s*(?:401|403)/i,
  /Invalid username or password/i,
  /terminal prompts disabled/i,
];

const NON_FAST_FORWARD_PATTERNS = [
  /\[rejected\].*\((?:non-fast-forward|fetch first|stale info)\)/i,
  /failed to push some refs/i,
  /Not possible to fast-forward/i,
  /non-fast-forward updates were rejected/i,
];

const REMOTE_NOT_CONFIGURED_PATTERNS = [
  /has no upstream branch/i,
  /There is no tracking information for the current branch/i,
  /No configured push destination/i,
  /does not appear to be a git repository/i,
  /No remote repository specified/i,
];

function extractConflictedFiles(raw: string): string[] {
  const files = new Set<string>();
  const normalized = raw.replace(/\r\n/g, '\n');
  for (const line of normalized.split('\n')) {
    const match = /Merge conflict in (.+)$/.exec(line.trim());
    if (match?.[1]) {
      files.add(match[1].trim());
    }
  }
  return Array.from(files);
}

/**
 * Classifies deterministic LC_ALL=C Git CLI errors into typed domain AppError variants.
 */
export function classifyGitError(
  operation: string,
  error: AppError,
  context?: { readonly branchName?: string },
): AppError {
  if (error.code !== 'GIT_COMMAND_ERROR') {
    return error;
  }

  const rawText = [error.message, error.details ?? ''].join('\n').replace(/\r\n/g, '\n');

  if (UNMERGED_PATTERN.test(rawText)) {
    return branchNotMergedError(context?.branchName ?? 'branch', error.details ?? error.message);
  }

  if (AUTH_PATTERNS.some((pattern) => pattern.test(rawText))) {
    return authError(`Authentication failed during ${operation}`, error.details ?? error.message);
  }

  if (NON_FAST_FORWARD_PATTERNS.some((pattern) => pattern.test(rawText))) {
    return nonFastForwardError(
      `${operation} rejected: remote contains commits you do not have locally (non-fast-forward)`,
      error.details ?? error.message,
    );
  }

  if (REMOTE_NOT_CONFIGURED_PATTERNS.some((pattern) => pattern.test(rawText))) {
    return remoteNotConfiguredError(
      `No upstream or remote configured for ${operation}`,
      error.details ?? error.message,
    );
  }

  if (CONFLICT_PATTERNS.some((pattern) => pattern.test(rawText))) {
    const conflictedFiles = extractConflictedFiles(rawText);
    const details =
      conflictedFiles.length > 0
        ? `Conflicted files: ${conflictedFiles.join(', ')}`
        : error.details;
    return conflictError(`${operation} paused due to merge conflicts`, details);
  }

  if (DIRTY_PATTERNS.some((pattern) => pattern.test(rawText))) {
    return dirtyWorkingTreeError(
      `Cannot ${operation}: working tree has uncommitted changes that would be overwritten`,
      error.details ?? error.message,
    );
  }

  return error;
}
