import { validationError, type AppError } from '@shared/kernel/errors';
import { err, ok, type Result } from '@shared/kernel/result';

const RECOMMENDED_SUBJECT_MAX_LENGTH = 72;

/**
 * Validated commit message separating subject and optional body.
 */
export class CommitMessage {
  private constructor(
    public readonly raw: string,
    public readonly subject: string,
    public readonly body: string,
    public readonly exceedsRecommendedLength: boolean,
  ) {}

  static create(raw: string): Result<CommitMessage, AppError> {
    const normalized = raw.replace(/\r\n/g, '\n').trim();
    if (normalized.length === 0) {
      return err(validationError('Commit message must not be empty'));
    }

    const lines = normalized.split('\n');
    const subject = (lines[0] ?? '').trim();
    if (subject.length === 0) {
      return err(validationError('Commit message subject must not be empty'));
    }

    const body = lines.slice(1).join('\n').trim();
    return ok(
      new CommitMessage(normalized, subject, body, subject.length > RECOMMENDED_SUBJECT_MAX_LENGTH),
    );
  }
}
