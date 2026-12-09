import type { FileDiff } from '@core/changes/domain/entities/FileDiff';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, ok, type Result } from '@shared/kernel/result';

export type PatchDirection = 'forward' | 'reverse';

/**
 * Synthesizes a valid unified diff patch for a single hunk or selected lines within a hunk.
 * Note: `--recount` on `git apply` recalculates hunk line counts automatically from body lines.
 */
export function buildHunkPatch(
  diff: FileDiff,
  hunkIndex: number,
  direction: PatchDirection,
  selectedLineIndices?: readonly number[],
): Result<string, AppError> {
  if (diff.isBinary) {
    return err(validationError(`Cannot build partial patch for binary file: ${diff.filePath}`));
  }

  const hunk = diff.hunks[hunkIndex];
  if (!hunk) {
    return err(validationError(`Hunk index ${hunkIndex} is out of range for ${diff.filePath}`));
  }

  const selectedSet =
    selectedLineIndices !== undefined ? new Set<number>(selectedLineIndices) : null;

  if (selectedSet !== null && selectedSet.size === 0) {
    return err(validationError('Select at least one changed line to apply'));
  }

  const bodyLines: string[] = [];
  let appliedChangeCount = 0;

  for (let i = 0; i < hunk.lines.length; i++) {
    const line = hunk.lines[i]!;
    if (line.kind === 'context') {
      bodyLines.push(` ${line.content}`);
      continue;
    }

    const isSelected = selectedSet === null || selectedSet.has(i);

    if (direction === 'forward') {
      if (line.kind === 'delete') {
        if (isSelected) {
          bodyLines.push(`-${line.content}`);
          appliedChangeCount += 1;
        } else {
          bodyLines.push(` ${line.content}`);
        }
      } else if (isSelected) {
        bodyLines.push(`+${line.content}`);
        appliedChangeCount += 1;
      }
    } else {
      if (line.kind === 'add') {
        if (isSelected) {
          bodyLines.push(`+${line.content}`);
          appliedChangeCount += 1;
        } else {
          bodyLines.push(` ${line.content}`);
        }
      } else if (isSelected) {
        bodyLines.push(`-${line.content}`);
        appliedChangeCount += 1;
      }
    }
  }

  if (appliedChangeCount === 0) {
    return err(validationError('Select at least one added or deleted line to apply'));
  }

  const oldPathHeader =
    diff.status === 'added' && hunk.oldStart === 0 && hunk.oldLines === 0
      ? '--- /dev/null'
      : `--- a/${diff.oldPath ?? diff.filePath}`;
  const newPathHeader =
    diff.status === 'deleted' && hunk.newStart === 0 && hunk.newLines === 0
      ? '+++ /dev/null'
      : `+++ b/${diff.filePath}`;

  return ok([oldPathHeader, newPathHeader, hunk.header, ...bodyLines, ''].join('\n'));
}
