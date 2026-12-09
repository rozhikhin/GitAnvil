import type { ChangeStatus, FileChange } from '@core/changes/domain/entities/FileChange';

export interface ParsedBranchHeader {
  readonly oid: string | null;
  readonly head: string | null;
  readonly upstream: string | null;
  readonly ahead: number;
  readonly behind: number;
  readonly isDetached: boolean;
}

export interface ParsedGitStatus {
  readonly branch: ParsedBranchHeader;
  readonly changes: FileChange[];
}

function mapPorcelainCodeToStatus(x: string, y: string): ChangeStatus {
  const combined = `${x}${y}`;
  if (combined.includes('U') || combined === 'AA' || combined === 'DD') return 'conflicted';
  if (x === 'R' || y === 'R') return 'renamed';
  if (x === 'A' || y === 'A') return 'added';
  if (x === 'D' || y === 'D') return 'deleted';
  return 'modified';
}

/**
 * Parses `git status --porcelain=v2 --branch -z` output.
 */
export function parseGitStatus(raw: string): ParsedGitStatus {
  const tokens = raw.split('\0');
  let oid: string | null = null;
  let head: string | null = null;
  let upstream: string | null = null;
  let ahead = 0;
  let behind = 0;
  let isDetached = false;

  const changes: FileChange[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const rawEntry = tokens[i];
    if (!rawEntry) continue;
    const entry = rawEntry.endsWith('\r') ? rawEntry.slice(0, -1) : rawEntry;

    if (entry.startsWith('# branch.oid ')) {
      const value = entry.slice('# branch.oid '.length).trim();
      oid = value === '(initial)' ? null : value;
      continue;
    }

    if (entry.startsWith('# branch.head ')) {
      const value = entry.slice('# branch.head '.length).trim();
      if (value === '(detached)') {
        isDetached = true;
        head = null;
      } else {
        head = value;
      }
      continue;
    }

    if (entry.startsWith('# branch.upstream ')) {
      upstream = entry.slice('# branch.upstream '.length).trim();
      continue;
    }

    if (entry.startsWith('# branch.ab ')) {
      const match = /\+(\d+)\s+-(\d+)/.exec(entry);
      if (match) {
        ahead = Number(match[1]);
        behind = Number(match[2]);
      }
      continue;
    }

    if (entry.startsWith('1 ')) {
      // 1 XY sub mH mI mW hH hI path
      const parts = entry.split(' ');
      const xy = parts[1] ?? '..';
      const path = parts.slice(8).join(' ');
      const x = xy[0] ?? '.';
      const y = xy[1] ?? '.';
      changes.push({
        path,
        oldPath: null,
        status: mapPorcelainCodeToStatus(x, y),
        staged: x !== '.',
        unstaged: y !== '.',
        insertions: null,
        deletions: null,
      });
      continue;
    }

    if (entry.startsWith('2 ')) {
      // 2 XY sub mH mI mW hH hI Xscore path \0 origPath
      const parts = entry.split(' ');
      const xy = parts[1] ?? '..';
      const path = parts.slice(9).join(' ');
      const origPath = tokens[i + 1] ?? null;
      i += 1;
      const x = xy[0] ?? '.';
      const y = xy[1] ?? '.';
      changes.push({
        path,
        oldPath: origPath,
        status: 'renamed',
        staged: x !== '.',
        unstaged: y !== '.',
        insertions: null,
        deletions: null,
      });
      continue;
    }

    if (entry.startsWith('u ')) {
      // u XY sub m1 m2 m3 mW h1 h2 h3 path
      const parts = entry.split(' ');
      const path = parts.slice(10).join(' ');
      changes.push({
        path,
        oldPath: null,
        status: 'conflicted',
        staged: false,
        unstaged: true,
        insertions: null,
        deletions: null,
      });
      continue;
    }

    if (entry.startsWith('? ')) {
      const path = entry.slice(2);
      changes.push({
        path,
        oldPath: null,
        status: 'untracked',
        staged: false,
        unstaged: true,
        insertions: null,
        deletions: null,
      });
    }
  }

  return {
    branch: { oid, head, upstream, ahead, behind, isDetached },
    changes,
  };
}
