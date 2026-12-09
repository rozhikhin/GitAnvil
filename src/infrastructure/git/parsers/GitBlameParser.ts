import type { BlameLine } from '@core/history/domain/entities/FileBlame';

interface CachedCommitMeta {
  authorName: string;
  authorEmail: string;
  authoredAt: string;
  summary: string;
}

const HEADER_REGEX = /^([0-9a-f]{40})\s+(\d+)\s+(\d+)(?:\s+\d+)?$/;
const ZERO_SHA_REGEX = /^0{40}$/;

/**
 * Parses `git blame --porcelain` output into structured BlameLine entries,
 * caching repeated commit metadata per SHA and flagging uncommitted lines (`0{40}`).
 */
export function parseGitBlamePorcelain(raw: string): BlameLine[] {
  if (!raw) return [];

  const rawLines = raw.split('\n');
  const lines: BlameLine[] = [];
  const metaCache = new Map<string, CachedCommitMeta>();

  let currentHash = '';
  let originalLineNumber = 1;
  let lineNumber = 1;
  let currentMeta: CachedCommitMeta = {
    authorName: '',
    authorEmail: '',
    authoredAt: '',
    summary: '',
  };

  for (const rawLine of rawLines) {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;

    if (line.startsWith('\t')) {
      if (!currentHash) continue;
      const isUncommitted = ZERO_SHA_REGEX.test(currentHash);
      const cached = metaCache.get(currentHash);
      const effectiveMeta = cached ?? currentMeta;
      if (!cached && currentMeta.authorName) {
        metaCache.set(currentHash, { ...currentMeta });
      }

      lines.push({
        lineNumber,
        originalLineNumber,
        commitHash: currentHash,
        shortHash: isUncommitted ? '0000000' : currentHash.slice(0, 7),
        authorName: isUncommitted ? 'Not Committed Yet' : effectiveMeta.authorName || 'Unknown',
        authorEmail: isUncommitted ? '' : effectiveMeta.authorEmail,
        authoredAt: effectiveMeta.authoredAt || new Date(0).toISOString(),
        summary: isUncommitted ? 'Uncommitted changes' : effectiveMeta.summary,
        content: line.slice(1),
        isUncommitted,
      });
      currentHash = '';
      continue;
    }

    const headerMatch = HEADER_REGEX.exec(line);
    if (headerMatch) {
      currentHash = headerMatch[1] ?? '';
      originalLineNumber = Number(headerMatch[2] ?? '1');
      lineNumber = Number(headerMatch[3] ?? '1');
      const existing = metaCache.get(currentHash);
      currentMeta = existing
        ? { ...existing }
        : { authorName: '', authorEmail: '', authoredAt: '', summary: '' };
      continue;
    }

    if (!currentHash) continue;

    if (line.startsWith('author ')) {
      currentMeta.authorName = line.slice('author '.length).trim();
    } else if (line.startsWith('author-mail ')) {
      currentMeta.authorEmail = line
        .slice('author-mail '.length)
        .trim()
        .replace(/^</, '')
        .replace(/>$/, '');
    } else if (line.startsWith('author-time ')) {
      const epochSec = Number(line.slice('author-time '.length).trim());
      if (Number.isFinite(epochSec)) {
        currentMeta.authoredAt = new Date(epochSec * 1000).toISOString();
      }
    } else if (line.startsWith('summary ')) {
      currentMeta.summary = line.slice('summary '.length).trim();
    }

    metaCache.set(currentHash, { ...currentMeta });
  }

  return lines;
}
