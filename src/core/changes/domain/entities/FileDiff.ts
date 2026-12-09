import type { ChangeStatus } from './FileChange';

export type DiffLineKind = 'context' | 'add' | 'delete';

export interface DiffLine {
  readonly kind: DiffLineKind;
  readonly oldLineNumber: number | null;
  readonly newLineNumber: number | null;
  readonly content: string;
}

export interface SideBySideRow {
  readonly left: DiffLine | null;
  readonly right: DiffLine | null;
}

export interface DiffHunk {
  readonly header: string;
  readonly oldStart: number;
  readonly oldLines: number;
  readonly newStart: number;
  readonly newLines: number;
  readonly lines: readonly DiffLine[];
  readonly sideBySideRows: readonly SideBySideRow[];
}

export interface FileDiff {
  readonly filePath: string;
  readonly oldPath: string | null;
  readonly status: ChangeStatus;
  readonly isBinary: boolean;
  readonly hunks: readonly DiffHunk[];
  readonly additions: number;
  readonly deletions: number;
}

/**
 * Aligns unified hunk lines into paired left/right rows for Side-by-Side diff view.
 */
export function buildSideBySideRows(lines: readonly DiffLine[]): SideBySideRow[] {
  const rows: SideBySideRow[] = [];
  let i = 0;

  while (i < lines.length) {
    const current = lines[i]!;
    if (current.kind === 'context') {
      rows.push({ left: current, right: current });
      i += 1;
      continue;
    }

    const deletes: DiffLine[] = [];
    while (i < lines.length && lines[i]?.kind === 'delete') {
      deletes.push(lines[i]!);
      i += 1;
    }

    const adds: DiffLine[] = [];
    while (i < lines.length && lines[i]?.kind === 'add') {
      adds.push(lines[i]!);
      i += 1;
    }

    const pairCount = Math.max(deletes.length, adds.length);
    for (let k = 0; k < pairCount; k++) {
      rows.push({
        left: deletes[k] ?? null,
        right: adds[k] ?? null,
      });
    }
  }

  return rows;
}
