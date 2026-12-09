import { CommitHash } from '@core/history/domain/value-objects/CommitHash';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, ok, type Result } from '@shared/kernel/result';
import type { InteractiveRebaseStepInput } from '../entities/InteractiveRebase';

function sanitizeTodoSubject(subject: string): string {
  return subject.replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Validates interactive rebase plan invariants before invoking Git.
 */
export function validateInteractiveRebasePlan(
  entries: readonly InteractiveRebaseStepInput[],
): Result<void, AppError> {
  if (entries.length === 0) {
    return err(validationError('Interactive rebase plan must include at least one commit'));
  }

  let hasKeptCommit = false;
  for (const entry of entries) {
    const hashRes = CommitHash.create(entry.hash);
    if (isErr(hashRes)) {
      return hashRes;
    }

    if (entry.action === 'drop') {
      continue;
    }

    if ((entry.action === 'squash' || entry.action === 'fixup') && !hasKeptCommit) {
      return err(
        validationError(
          `Cannot ${entry.action} commit '${entry.hash.slice(0, 7)}' without a preceding kept commit`,
        ),
      );
    }

    if (entry.action === 'reword' && (!entry.newMessage || entry.newMessage.trim().length === 0)) {
      return err(
        validationError(
          `Reword commit '${entry.hash.slice(0, 7)}' requires a non-empty commit message`,
        ),
      );
    }

    hasKeptCommit = true;
  }

  return ok(undefined);
}

/**
 * Serializes rebase steps into a newline-safe git-rebase-todo sequence file.
 */
export function serializeRebaseTodo(entries: readonly InteractiveRebaseStepInput[]): string {
  return (
    entries
      .map((entry) => {
        const subject = sanitizeTodoSubject(entry.subject);
        return `${entry.action} ${entry.hash.trim()} ${subject}`.trimEnd();
      })
      .join('\n') + '\n'
  );
}

/**
 * Computes the exact sequence of `GIT_EDITOR` prompts Git emits for `reword` and contiguous `squash` runs.
 * Note: `fixup` skips `GIT_EDITOR` unless part of a run containing at least one `squash`.
 */
export function buildRebaseMessageQueue(
  entries: readonly InteractiveRebaseStepInput[],
): Array<string | null> {
  const queue: Array<string | null> = [];
  const kept = entries.filter((e) => e.action !== 'drop');

  let i = 0;
  while (i < kept.length) {
    const entry = kept[i]!;

    if (entry.action === 'reword') {
      queue.push(entry.newMessage?.trim() ? entry.newMessage : null);
    }

    // Inspect any trailing squash/fixup run attached to this kept commit
    let j = i + 1;
    let hasSquashInRun = false;
    let runMessage: string | null = null;
    while (j < kept.length && (kept[j]!.action === 'squash' || kept[j]!.action === 'fixup')) {
      const follower = kept[j]!;
      if (follower.action === 'squash') {
        hasSquashInRun = true;
        if (follower.newMessage && follower.newMessage.trim().length > 0) {
          runMessage = follower.newMessage;
        }
      }
      j += 1;
    }

    if (hasSquashInRun) {
      queue.push(runMessage);
    }

    i = j;
  }

  return queue;
}
