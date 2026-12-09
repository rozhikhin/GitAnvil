import { describe, expect, it } from 'vitest';
import { parseGitStatus } from '@infra/git/parsers/GitStatusParser';

describe('GitStatusParser (porcelain v2 -z)', () => {
  it('parses branch header, modified, added, deleted, renamed, untracked, and conflicted entries', () => {
    const raw = [
      '# branch.oid 0123456789abcdef0123456789abcdef01234567',
      '# branch.head feature/dag-renderer',
      '# branch.upstream origin/feature/dag-renderer',
      '# branch.ab +2 -1',
      '1 M. N... 100644 100644 100644 aaa bbb src/staged.ts',
      '1 .M N... 100644 100644 100644 aaa bbb src/unstaged.ts',
      '1 A. N... 000000 100644 100644 000 bbb src/added.ts',
      '1 .D N... 100644 100644 000000 aaa 000 src/deleted.ts',
      '2 R. N... 100644 100644 100644 aaa bbb R100 src/new-name.ts\0src/old-name.ts',
      'u UU N... 100644 100644 100644 100644 aaa bbb ccc src/conflict.ts',
      '? src/untracked file.ts',
      '',
    ].join('\0');

    const parsed = parseGitStatus(raw);

    expect(parsed.branch).toEqual({
      oid: '0123456789abcdef0123456789abcdef01234567',
      head: 'feature/dag-renderer',
      upstream: 'origin/feature/dag-renderer',
      ahead: 2,
      behind: 1,
      isDetached: false,
    });

    expect(parsed.changes).toEqual([
      {
        path: 'src/staged.ts',
        oldPath: null,
        status: 'modified',
        staged: true,
        unstaged: false,
        insertions: null,
        deletions: null,
      },
      {
        path: 'src/unstaged.ts',
        oldPath: null,
        status: 'modified',
        staged: false,
        unstaged: true,
        insertions: null,
        deletions: null,
      },
      {
        path: 'src/added.ts',
        oldPath: null,
        status: 'added',
        staged: true,
        unstaged: false,
        insertions: null,
        deletions: null,
      },
      {
        path: 'src/deleted.ts',
        oldPath: null,
        status: 'deleted',
        staged: false,
        unstaged: true,
        insertions: null,
        deletions: null,
      },
      {
        path: 'src/new-name.ts',
        oldPath: 'src/old-name.ts',
        status: 'renamed',
        staged: true,
        unstaged: false,
        insertions: null,
        deletions: null,
      },
      {
        path: 'src/conflict.ts',
        oldPath: null,
        status: 'conflicted',
        staged: false,
        unstaged: true,
        insertions: null,
        deletions: null,
      },
      {
        path: 'src/untracked file.ts',
        oldPath: null,
        status: 'untracked',
        staged: false,
        unstaged: true,
        insertions: null,
        deletions: null,
      },
    ]);
  });

  it('handles detached HEAD and initial unborn branch cleanly', () => {
    const raw = ['# branch.oid (initial)', '# branch.head (detached)', ''].join('\0');
    const parsed = parseGitStatus(raw);

    expect(parsed.branch.oid).toBeNull();
    expect(parsed.branch.head).toBeNull();
    expect(parsed.branch.isDetached).toBe(true);
    expect(parsed.changes).toEqual([]);
  });

  it('strips trailing CR from Windows CRLF branch headers if present', () => {
    const raw = [
      '# branch.oid 0123456789abcdef0123456789abcdef01234567\r',
      '# branch.head main\r',
      '# branch.upstream origin/main\r',
      '# branch.ab +1 -0\r',
      '',
    ].join('\0');

    const parsed = parseGitStatus(raw);
    expect(parsed.branch).toEqual({
      oid: '0123456789abcdef0123456789abcdef01234567',
      head: 'main',
      upstream: 'origin/main',
      ahead: 1,
      behind: 0,
      isDetached: false,
    });
  });
});
