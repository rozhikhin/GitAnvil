import type { Commit, CommitRef } from '@core/history/domain/entities/Commit';

const RECORD_SEPARATOR = '\x1e';
const UNIT_SEPARATOR = '\x1f';

export const GIT_LOG_FORMAT = `${RECORD_SEPARATOR}%H${UNIT_SEPARATOR}%P${UNIT_SEPARATOR}%an${UNIT_SEPARATOR}%ae${UNIT_SEPARATOR}%aI${UNIT_SEPARATOR}%s${UNIT_SEPARATOR}%b${UNIT_SEPARATOR}%D`;

function parseDecorations(rawDecorations: string): CommitRef[] {
  const trimmed = rawDecorations.trim();
  if (!trimmed) return [];

  const refs: CommitRef[] = [];
  for (const part of trimmed.split(',')) {
    const token = part.trim();
    if (!token) continue;

    if (token.startsWith('HEAD -> ')) {
      refs.push({ name: token.slice('HEAD -> '.length).trim(), kind: 'head' });
    } else if (token === 'HEAD') {
      refs.push({ name: 'HEAD', kind: 'head' });
    } else if (token.startsWith('tag: ')) {
      refs.push({ name: token.slice('tag: '.length).trim(), kind: 'tag' });
    } else if (token.includes('/')) {
      refs.push({ name: token, kind: 'remote-branch' });
    } else {
      refs.push({ name: token, kind: 'local-branch' });
    }
  }
  return refs;
}

/**
 * Parses `git log --format=<GIT_LOG_FORMAT>` output into Commit domain entities.
 */
export function parseGitLog(raw: string): Commit[] {
  const records = raw.replace(/\r\n/g, '\n').split(RECORD_SEPARATOR);
  const commits: Commit[] = [];

  for (const record of records) {
    const cleaned = record.trim();
    if (!cleaned) continue;

    const fields = record.split(UNIT_SEPARATOR);
    if (fields.length < 8) continue;

    const hash = (fields[0] ?? '').trim();
    if (!hash) continue;

    const parentsRaw = (fields[1] ?? '').trim();
    const parentHashes = parentsRaw ? parentsRaw.split(/\s+/).filter(Boolean) : [];
    const authorName = (fields[2] ?? '').trim();
    const authorEmail = (fields[3] ?? '').trim();
    const authoredAt = (fields[4] ?? '').trim();
    const subject = (fields[5] ?? '').trim();
    const body = (fields[6] ?? '').trim();
    const decorations = fields[7] ?? '';

    commits.push({
      hash,
      shortHash: hash.slice(0, 7),
      parentHashes,
      authorName,
      authorEmail,
      authoredAt,
      subject,
      body,
      refs: parseDecorations(decorations),
    });
  }

  return commits;
}
