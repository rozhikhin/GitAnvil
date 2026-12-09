import type { WorktreeInfo } from '@core/repository/domain/entities/WorktreeInfo';

function normalizeWorktreePath(rawPath: string, isWindows: boolean): string {
  const slashed = rawPath.trim().replace(/\\/g, '/');
  const trimmed =
    slashed === '/' || /^[A-Za-z]:\/+$/.test(slashed)
      ? slashed.replace(/\/+$/, '/')
      : slashed.replace(/\/+$/, '');
  return isWindows ? trimmed.toLowerCase() : trimmed;
}

interface RawWorktreeStanza {
  path: string;
  headCommitHash: string | null;
  branch: string | null;
  isBare: boolean;
  isDetached: boolean;
  isLocked: boolean;
  lockReason: string | null;
  isPrunable: boolean;
  prunableReason: string | null;
}

function finalizeStanza(
  raw: RawWorktreeStanza,
  index: number,
  normalizedCurrent: string,
  isWindows: boolean,
): WorktreeInfo {
  const segments = raw.path.split(/[\\/]/).filter(Boolean);
  const name = segments[segments.length - 1] ?? raw.path;
  const normalizedPath = normalizeWorktreePath(raw.path, isWindows);

  return {
    path: raw.path,
    name,
    headCommitHash: raw.headCommitHash,
    shortHash: raw.headCommitHash ? raw.headCommitHash.slice(0, 7) : null,
    branch: raw.branch,
    isBare: raw.isBare,
    isDetached: raw.isDetached,
    isMain: index === 0,
    isCurrent: normalizedPath === normalizedCurrent,
    isLocked: raw.isLocked,
    lockReason: raw.lockReason,
    isPrunable: raw.isPrunable,
    prunableReason: raw.prunableReason,
  };
}

/**
 * Parses `git worktree list --porcelain` across Linux and Windows path conventions.
 */
export function parseGitWorktrees(
  porcelainOutput: string,
  currentRepoPath: string,
  isWindows = false,
): WorktreeInfo[] {
  const normalizedCurrent = normalizeWorktreePath(currentRepoPath, isWindows);
  const normalized = porcelainOutput.replace(/\r\n/g, '\n');
  const stanzas: RawWorktreeStanza[] = [];
  let current: RawWorktreeStanza | null = null;

  for (const rawLine of normalized.split('\n')) {
    const line = rawLine.trimEnd();
    if (line.length === 0) {
      if (current) {
        stanzas.push(current);
        current = null;
      }
      continue;
    }

    if (line.startsWith('worktree ')) {
      if (current) {
        stanzas.push(current);
      }
      current = {
        path: line.slice('worktree '.length).trim(),
        headCommitHash: null,
        branch: null,
        isBare: false,
        isDetached: false,
        isLocked: false,
        lockReason: null,
        isPrunable: false,
        prunableReason: null,
      };
      continue;
    }

    if (!current) continue;

    if (line.startsWith('HEAD ')) {
      current.headCommitHash = line.slice('HEAD '.length).trim();
    } else if (line.startsWith('branch ')) {
      const ref = line.slice('branch '.length).trim();
      current.branch = ref.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : ref;
    } else if (line === 'bare') {
      current.isBare = true;
    } else if (line === 'detached') {
      current.isDetached = true;
    } else if (line === 'locked' || line.startsWith('locked ')) {
      current.isLocked = true;
      const reason = line.slice('locked'.length).trim();
      current.lockReason = reason.length > 0 ? reason : null;
    } else if (line === 'prunable' || line.startsWith('prunable ')) {
      current.isPrunable = true;
      const reason = line.slice('prunable'.length).trim();
      current.prunableReason = reason.length > 0 ? reason : null;
    }
  }

  if (current) {
    stanzas.push(current);
  }

  return stanzas.map((stanza, index) =>
    finalizeStanza(stanza, index, normalizedCurrent, isWindows),
  );
}
