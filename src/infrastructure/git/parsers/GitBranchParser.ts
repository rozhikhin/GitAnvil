import type { Branch } from '@core/branches/domain/entities/Branch';
import type { Tag } from '@core/branches/domain/entities/Tag';

export const GIT_BRANCH_FORMAT =
  '%(HEAD)\t%(refname:short)\t%(refname)\t%(upstream:short)\t%(upstream:track)\t%(objectname:short)';

export const GIT_TAG_FORMAT = '%(refname:short)\t%(objectname:short)';

function parseAheadBehind(track: string): { ahead: number; behind: number } {
  let ahead = 0;
  let behind = 0;
  const aheadMatch = /ahead (\d+)/.exec(track);
  const behindMatch = /behind (\d+)/.exec(track);
  if (aheadMatch) ahead = Number(aheadMatch[1]);
  if (behindMatch) behind = Number(behindMatch[1]);
  return { ahead, behind };
}

/**
 * Parses `git for-each-ref --format=<GIT_BRANCH_FORMAT> refs/heads refs/remotes`.
 */
export function parseGitBranches(raw: string): Branch[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const branches: Branch[] = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    const [headMark, shortName, fullName, upstream, track, commitHash] = line.split('\t');
    if (!shortName || !fullName) continue;
    if (fullName.endsWith('/HEAD')) continue;

    const kind = fullName.startsWith('refs/remotes/') ? 'remote' : 'local';
    const { ahead, behind } = parseAheadBehind(track ?? '');

    branches.push({
      name: shortName,
      fullName,
      kind,
      isHead: headMark === '*',
      upstream: upstream && upstream.length > 0 ? upstream : null,
      ahead,
      behind,
      lastCommitHash: (commitHash ?? '').trim(),
      isFavorite: false,
    });
  }

  return branches;
}

/**
 * Parses `git for-each-ref --format=<GIT_TAG_FORMAT> refs/tags`.
 */
export function parseGitTags(raw: string): Tag[] {
  const tags: Tag[] = [];
  for (const line of raw.replace(/\r\n/g, '\n').split('\n')) {
    if (!line.trim()) continue;
    const [name, targetHash] = line.split('\t');
    if (!name) continue;
    tags.push({ name: name.trim(), targetHash: (targetHash ?? '').trim() });
  }
  return tags;
}
