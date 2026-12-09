import { describe, expect, it } from 'vitest';
import { parseGitBlamePorcelain } from '@infra/git/parsers/GitBlameParser';

describe('GitBlameParser', () => {
  it('parses porcelain blame with cached commit metadata, CRLF, tabs in code, and uncommitted lines', () => {
    const sha1 = 'a'.repeat(40);
    const zeroSha = '0'.repeat(40);

    const raw = [
      `${sha1} 1 1 2`,
      'author Alex Mercer',
      'author-mail <alex@gitanvil.dev>',
      'author-time 1700000000',
      'author-tz +0000',
      'summary feat: initial file',
      'filename src/app.ts',
      '\texport const a = 1;',
      `${sha1} 2 2`,
      '\t\tconst indented = true;',
      `${zeroSha} 3 3 1`,
      'author Not Committed Yet',
      'author-mail <not.committed.yet>',
      'author-time 1700001000',
      'summary Version of src/app.ts from index',
      'filename src/app.ts',
      '\texport const dirty = 2;',
      '',
    ].join('\r\n');

    const lines = parseGitBlamePorcelain(raw);
    expect(lines).toHaveLength(3);

    expect(lines[0]).toMatchObject({
      lineNumber: 1,
      originalLineNumber: 1,
      commitHash: sha1,
      shortHash: 'aaaaaaa',
      authorName: 'Alex Mercer',
      authorEmail: 'alex@gitanvil.dev',
      summary: 'feat: initial file',
      content: 'export const a = 1;',
      isUncommitted: false,
    });

    // Second line inherits cached metadata for sha1 and preserves leading code tab
    expect(lines[1]).toMatchObject({
      lineNumber: 2,
      commitHash: sha1,
      authorName: 'Alex Mercer',
      summary: 'feat: initial file',
      content: '\tconst indented = true;',
      isUncommitted: false,
    });

    // Zero SHA is marked uncommitted
    expect(lines[2]).toMatchObject({
      lineNumber: 3,
      commitHash: zeroSha,
      shortHash: '0000000',
      authorName: 'Not Committed Yet',
      summary: 'Uncommitted changes',
      content: 'export const dirty = 2;',
      isUncommitted: true,
    });
  });
});
