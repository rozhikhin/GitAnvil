import { describe, expect, it } from 'vitest';
import { parseGitWorktrees } from '@infra/git/parsers/GitWorktreeParser';

describe('GitWorktreeParser', () => {
  it('parses main, linked, detached, locked, and prunable worktrees across Windows and POSIX paths', () => {
    const porcelain = [
      'worktree C:/Repos/GitAnvil',
      'HEAD aaaa111122223333444455556666777788889999',
      'branch refs/heads/main',
      '',
      'worktree C:/Repos/GitAnvil-wt-release',
      'HEAD bbbb222233334444555566667777888899990000',
      'branch refs/heads/release/0.2',
      'locked active release build',
      '',
      'worktree C:/Repos/GitAnvil-wt-detached',
      'HEAD cccc333344445555666677778888999900001111',
      'detached',
      'prunable gitdir file points to non-existent location',
      '',
    ].join('\r\n');

    const parsed = parseGitWorktrees(porcelain, 'c:\\Repos\\GitAnvil-wt-release\\', true);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toEqual({
      path: 'C:/Repos/GitAnvil',
      name: 'GitAnvil',
      headCommitHash: 'aaaa111122223333444455556666777788889999',
      shortHash: 'aaaa111',
      branch: 'main',
      isBare: false,
      isDetached: false,
      isMain: true,
      isCurrent: false,
      isLocked: false,
      lockReason: null,
      isPrunable: false,
      prunableReason: null,
    });
    expect(parsed[1]).toEqual({
      path: 'C:/Repos/GitAnvil-wt-release',
      name: 'GitAnvil-wt-release',
      headCommitHash: 'bbbb222233334444555566667777888899990000',
      shortHash: 'bbbb222',
      branch: 'release/0.2',
      isBare: false,
      isDetached: false,
      isMain: false,
      isCurrent: true,
      isLocked: true,
      lockReason: 'active release build',
      isPrunable: false,
      prunableReason: null,
    });
    expect(parsed[2]).toEqual({
      path: 'C:/Repos/GitAnvil-wt-detached',
      name: 'GitAnvil-wt-detached',
      headCommitHash: 'cccc333344445555666677778888999900001111',
      shortHash: 'cccc333',
      branch: null,
      isBare: false,
      isDetached: true,
      isMain: false,
      isCurrent: false,
      isLocked: false,
      lockReason: null,
      isPrunable: true,
      prunableReason: 'gitdir file points to non-existent location',
    });
  });
});
