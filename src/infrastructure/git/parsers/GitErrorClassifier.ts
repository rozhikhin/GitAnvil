import {
  branchNotMergedError,
  conflictError,
  dirtyWorkingTreeError,
  type AppError,
} from '@shared/kernel/errors';

const DIRTY_PATTERNS = [
  /would be overwritten/i,
  /please commit your changes or stash them/i,
  /you have unstaged changes/i,
  /your index contains uncommitted changes/i,
  /local changes.*would be overwritten/i,
  /cannot (?:pull with )?rebase: you have unstaged changes/i,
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
