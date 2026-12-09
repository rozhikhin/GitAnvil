import { validationError, type AppError } from '@shared/kernel/errors';
import { err, ok, type Result } from '@shared/kernel/result';

/**
 * Validated Git branch ref name (subset of `git check-ref-format` rules).
 */
export class BranchRef {
  private constructor(public readonly value: string) {}

  static create(raw: string): Result<BranchRef, AppError> {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(validationError('Branch name must not be empty'));
    }
    if (trimmed.startsWith('-') || trimmed.startsWith('/') || trimmed.endsWith('/')) {
      return err(validationError(`Invalid branch ref name: ${raw}`));
    }
    if (trimmed.endsWith('.lock') || trimmed.includes('..') || trimmed.includes('//')) {
      return err(validationError(`Invalid branch ref name: ${raw}`));
    }
    if (/[\s~^:?*[\\@{]/.test(trimmed)) {
      return err(validationError(`Branch ref contains forbidden characters: ${raw}`));
    }
    return ok(new BranchRef(trimmed));
  }
}
