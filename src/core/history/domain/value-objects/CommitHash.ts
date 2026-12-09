import { validationError, type AppError } from '@shared/kernel/errors';
import { err, ok, type Result } from '@shared/kernel/result';

const HEX_HASH_PATTERN = /^[0-9a-fA-F]{7,64}$/;

/**
 * Validated Git commit object ID (SHA-1 / SHA-256 hex).
 */
export class CommitHash {
  private constructor(public readonly value: string) {}

  static create(raw: string): Result<CommitHash, AppError> {
    const trimmed = raw.trim();
    if (!HEX_HASH_PATTERN.test(trimmed)) {
      return err(validationError(`Invalid commit hash: ${raw}`));
    }
    return ok(new CommitHash(trimmed.toLowerCase()));
  }

  short(length = 7): string {
    return this.value.slice(0, length);
  }
}
