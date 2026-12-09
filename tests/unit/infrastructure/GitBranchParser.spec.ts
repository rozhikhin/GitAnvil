import { describe, expect, it } from 'vitest';
import { parseGitBranches, parseGitTags } from '@infra/git/parsers/GitBranchParser';

describe('GitBranchParser', () => {
  it('parses local and remote branches with ahead/behind counts', () => {
    const raw = [
      '*\tmain\trefs/heads/main\torigin/main\t[ahead 2, behind 1]\tabc1234',
      ' \tfeature/dag\trefs/heads/feature/dag\t\t\tdef5678',
      ' \torigin/main\trefs/remotes/origin/main\t\t\t1112223',
      ' \torigin/HEAD\trefs/remotes/origin/HEAD\t\t\t1112223',
    ].join('\n');

    const branches = parseGitBranches(raw);
    expect(branches).toHaveLength(3); // skips origin/HEAD symbolic pointer

    expect(branches[0]).toEqual({
      name: 'main',
      fullName: 'refs/heads/main',
      kind: 'local',
      isHead: true,
      upstream: 'origin/main',
      ahead: 2,
      behind: 1,
      lastCommitHash: 'abc1234',
      isFavorite: false,
    });

    expect(branches[2]?.kind).toBe('remote');
    expect(branches[2]?.name).toBe('origin/main');
  });

  it('parses tags cleanly', () => {
    const raw = ['v0.1.0\taaa111', 'v0.2.0-rc1\tbbb222'].join('\n');
    expect(parseGitTags(raw)).toEqual([
      { name: 'v0.1.0', targetHash: 'aaa111' },
      { name: 'v0.2.0-rc1', targetHash: 'bbb222' },
    ]);
  });

  it('handles Windows CRLF line endings cleanly in branches and tags', () => {
    const rawBranches = [
      '*\tmain\trefs/heads/main\torigin/main\t[ahead 1]\tabc1234',
      ' \tdevelop\trefs/heads/develop\t\t\tdef5678',
    ].join('\r\n');

    const branches = parseGitBranches(rawBranches);
    expect(branches).toHaveLength(2);
    expect(branches[0]?.lastCommitHash).toBe('abc1234');
    expect(branches[1]?.lastCommitHash).toBe('def5678');

    const rawTags = ['v1.0.0\t1234567', 'v1.1.0\t89abcde'].join('\r\n');
    expect(parseGitTags(rawTags)).toEqual([
      { name: 'v1.0.0', targetHash: '1234567' },
      { name: 'v1.1.0', targetHash: '89abcde' },
    ]);
  });
});
