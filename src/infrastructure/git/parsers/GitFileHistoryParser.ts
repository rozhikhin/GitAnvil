import type { ChangeStatus } from '@core/changes/domain/entities/FileChange';
import type { Commit } from '@core/history/domain/entities/Commit';
import type { FileHistoryEntry } from '@core/history/domain/entities/FileHistory';

export const GIT_FILE_HISTORY_FORMAT = '%x1e%H%x1f%h%x1f%P%x1f%an%x1f%ae%x1f%aI%x1f%s%x1f%b%x1f';

function parseStatusLine(
  line: string,
  fallbackPath: string,
): { status: ChangeStatus; pathAtCommit: string; previousPath: string | null } | null {
  const trimmed = line.replace(/\r$/, '').trim();
  if (!trimmed) return null;

  const parts = trimmed.split('\t');
  const codeToken = parts[0] ?? '';
  const code = codeToken[0] ?? '';

  if (code === 'R' || code === 'C') {
    const oldPath = parts[1] ?? null;
    const newPath = parts[2] ?? fallbackPath;
    return {
      status: 'renamed',
      pathAtCommit: newPath,
      previousPath: oldPath,
    };
  }

  const filePath = parts[1] ?? fallbackPath;
  let status: ChangeStatus = 'modified';
  if (code === 'A') status = 'added';
  else if (code === 'D') status = 'deleted';
  else if (code === 'U') status = 'conflicted';

  return {
    status,
    pathAtCommit: filePath,
    previousPath: null,
  };
}

/**
 * Parses `git log --follow --name-status --format=GIT_FILE_HISTORY_FORMAT` output.
 */
export function parseGitFileHistory(raw: string, requestedFilePath: string): FileHistoryEntry[] {
  if (!raw.trim()) return [];

  const records = raw.split('\x1e').filter((r) => r.trim().length > 0);
  const entries: FileHistoryEntry[] = [];

  for (const record of records) {
    const fields = record.split('\x1f');
    const hash = (fields[0] ?? '').trim();
    if (!hash) continue;

    const shortHash = (fields[1] ?? hash.slice(0, 7)).trim();
    const parentsRaw = (fields[2] ?? '').trim();
    const parentHashes = parentsRaw ? parentsRaw.split(/\s+/).filter(Boolean) : [];
    const authorName = (fields[3] ?? '').trim();
    const authorEmail = (fields[4] ?? '').trim();
    const authoredAt = (fields[5] ?? '').trim();
    const subject = (fields[6] ?? '').trim();
    const body = (fields[7] ?? '').trim();
    const nameStatusRaw = fields[8] ?? '';

    const commit: Commit = {
      hash,
      shortHash,
      parentHashes,
      authorName,
      authorEmail,
      authoredAt,
      subject,
      body,
      refs: [],
    };

    const statusLines = nameStatusRaw.replace(/\r\n/g, '\n').split('\n');
    let parsedFile: {
      status: ChangeStatus;
      pathAtCommit: string;
      previousPath: string | null;
    } | null = null;
    for (const line of statusLines) {
      const candidate = parseStatusLine(line, requestedFilePath);
      if (candidate) {
        parsedFile = candidate;
        break;
      }
    }

    entries.push({
      commit,
      pathAtCommit: parsedFile?.pathAtCommit ?? requestedFilePath,
      previousPath: parsedFile?.previousPath ?? null,
      status: parsedFile?.status ?? 'modified',
    });
  }

  return entries;
}
