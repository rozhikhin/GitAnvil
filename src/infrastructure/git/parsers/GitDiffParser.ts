import type { ChangeStatus } from '@core/changes/domain/entities/FileChange';
import {
  buildSideBySideRows,
  type DiffHunk,
  type DiffLine,
  type FileDiff,
} from '@core/changes/domain/entities/FileDiff';

const HUNK_HEADER_REGEX = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/;

/**
 * Parses unified `git diff` output for a single file into structured hunks and Side-by-Side rows.
 */
export function parseGitDiff(
  filePath: string,
  rawDiff: string,
  status: ChangeStatus = 'modified',
  oldPath: string | null = null,
): FileDiff {
  const lines = rawDiff.replace(/\r\n/g, '\n').split('\n');
  const isBinary = lines.some(
    (line) => line.startsWith('Binary files ') || line === 'GIT binary patch',
  );

  if (isBinary) {
    return {
      filePath,
      oldPath,
      status,
      isBinary: true,
      hunks: [],
      additions: 0,
      deletions: 0,
    };
  }

  const hunks: DiffHunk[] = [];
  let currentHunkMeta: {
    header: string;
    oldStart: number;
    oldLines: number;
    newStart: number;
    newLines: number;
  } | null = null;
  let currentLines: DiffLine[] = [];
  let oldLine = 0;
  let newLine = 0;
  let totalAdditions = 0;
  let totalDeletions = 0;

  const flushHunk = (): void => {
    if (!currentHunkMeta) return;
    hunks.push({
      ...currentHunkMeta,
      lines: currentLines,
      sideBySideRows: buildSideBySideRows(currentLines),
    });
    currentHunkMeta = null;
    currentLines = [];
  };

  for (const line of lines) {
    const hunkMatch = HUNK_HEADER_REGEX.exec(line);
    if (hunkMatch) {
      flushHunk();
      const oldStart = Number(hunkMatch[1]);
      const oldLinesCount = hunkMatch[2] !== undefined ? Number(hunkMatch[2]) : 1;
      const newStart = Number(hunkMatch[3]);
      const newLinesCount = hunkMatch[4] !== undefined ? Number(hunkMatch[4]) : 1;
      currentHunkMeta = {
        header: line,
        oldStart,
        oldLines: oldLinesCount,
        newStart,
        newLines: newLinesCount,
      };
      oldLine = oldStart;
      newLine = newStart;
      continue;
    }

    if (!currentHunkMeta) continue;

    if (line.startsWith('+')) {
      totalAdditions += 1;
      currentLines.push({
        kind: 'add',
        oldLineNumber: null,
        newLineNumber: newLine++,
        content: line.slice(1),
      });
    } else if (line.startsWith('-')) {
      totalDeletions += 1;
      currentLines.push({
        kind: 'delete',
        oldLineNumber: oldLine++,
        newLineNumber: null,
        content: line.slice(1),
      });
    } else if (line.startsWith(' ')) {
      currentLines.push({
        kind: 'context',
        oldLineNumber: oldLine++,
        newLineNumber: newLine++,
        content: line.slice(1),
      });
    }
  }

  flushHunk();

  return {
    filePath,
    oldPath,
    status,
    isBinary: false,
    hunks,
    additions: totalAdditions,
    deletions: totalDeletions,
  };
}
