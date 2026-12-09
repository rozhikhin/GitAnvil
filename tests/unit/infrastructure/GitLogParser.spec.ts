import { describe, expect, it } from 'vitest';
import { parseGitLog } from '@infra/git/parsers/GitLogParser';

const RS = '\x1e';
const US = '\x1f';

describe('GitLogParser', () => {
  it('parses commits with multiple parents, multiline bodies, and decorations', () => {
    const record1 = [
      'abcdef1234567890abcdef1234567890abcdef12',
      '1111111111111111111111111111111111111111 2222222222222222222222222222222222222222',
      'Alex',
      'alex@gitanvil.dev',
      '2026-12-09T11:30:00+03:00',
      'Merge branch feature/dag into main',
      'Includes SVG lane calculation.\nAnd edge curves.',
      'HEAD -> main, origin/main, tag: v0.2.0',
    ].join(US);

    const record2 = [
      '1111111111111111111111111111111111111111',
      '',
      'Bob',
      'bob@gitanvil.dev',
      '2026-12-08T09:00:00+03:00',
      'chore: initial commit',
      '',
      '',
    ].join(US);

    const commits = parseGitLog(`${RS}${record1}${RS}${record2}`);

    expect(commits).toHaveLength(2);
    expect(commits[0]).toEqual({
      hash: 'abcdef1234567890abcdef1234567890abcdef12',
      shortHash: 'abcdef1',
      parentHashes: [
        '1111111111111111111111111111111111111111',
        '2222222222222222222222222222222222222222',
      ],
      authorName: 'Alex',
      authorEmail: 'alex@gitanvil.dev',
      authoredAt: '2026-12-09T11:30:00+03:00',
      subject: 'Merge branch feature/dag into main',
      body: 'Includes SVG lane calculation.\nAnd edge curves.',
      refs: [
        { name: 'main', kind: 'head' },
        { name: 'origin/main', kind: 'remote-branch' },
        { name: 'v0.2.0', kind: 'tag' },
      ],
    });

    expect(commits[1]?.parentHashes).toEqual([]);
    expect(commits[1]?.refs).toEqual([]);
  });

  it('normalizes Windows CRLF in commit body and trailing record separators', () => {
    const record = [
      'abcdef1234567890abcdef1234567890abcdef12',
      '',
      'Alex',
      'alex@gitanvil.dev',
      '2026-12-09T11:30:00+03:00',
      'fix: windows line endings',
      'Line one\r\nLine two\r\n',
      'HEAD -> main\r\n',
    ].join(US);

    const commits = parseGitLog(`${RS}${record}\r\n`);
    expect(commits).toHaveLength(1);
    expect(commits[0]?.body).toBe('Line one\nLine two');
    expect(commits[0]?.refs).toEqual([{ name: 'main', kind: 'head' }]);
  });
});
