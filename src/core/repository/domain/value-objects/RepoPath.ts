import { validationError, type AppError } from '@shared/kernel/errors';
import { err, ok, type Result } from '@shared/kernel/result';

export const DEMO_REPO_PATH = 'demo://gitanvil';
export const DEMO_REPO_NAME = 'GitAnvil Demo';

/**
 * Validated repository path supporting both local filesystem paths and the built-in Demo Workspace.
 */
export class RepoPath {
  private constructor(
    public readonly value: string,
    public readonly isDemo: boolean,
    public readonly basename: string,
  ) {}

  static create(raw: string): Result<RepoPath, AppError> {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(validationError('Repository path must not be empty'));
    }
    if (trimmed.includes('\0')) {
      return err(validationError('Repository path contains invalid null byte'));
    }
    if (trimmed === DEMO_REPO_PATH || trimmed.startsWith('demo://')) {
      return ok(new RepoPath(trimmed, true, DEMO_REPO_NAME));
    }

    let normalized: string;
    if (/^[A-Za-z]:[\\/]+$/.test(trimmed)) {
      normalized = `${trimmed.slice(0, 2)}${trimmed[2]}`;
    } else if (/^\/+$/.test(trimmed)) {
      normalized = '/';
    } else {
      normalized = trimmed.replace(/[\\/]+$/, '') || trimmed;
    }

    const segments = normalized.split(/[\\/]/).filter(Boolean);
    const basename = segments[segments.length - 1] ?? normalized;
    return ok(new RepoPath(normalized, false, basename));
  }
}
