import { describe, expect, it } from 'vitest';
import { parseGitFileHistory } from '@infra/git/parsers/GitFileHistoryParser';

describe('GitFileHistoryParser', () => {
  it('parses file history across renames and CRLF output', () => {
    const raw = [
      `\x1e${'b'.repeat(40)}\x1fbbbbbbb\x1f${'a'.repeat(40)}\x1fElena Vance\x1felena@gitanvil.dev\x1f2026-12-09T12:00:00Z\x1frefactor: rename helper\x1fMoved into core.\x1f\r\nR100\tsrc/old name.ts\tsrc/new name.ts\r\n`,
      `\x1e${'a'.repeat(40)}\x1faaaaaaa\x1f\x1fAlex Mercer\x1falex@gitanvil.dev\x1f2026-12-08T09:00:00Z\x1ffeat: create helper\x1f\x1f\r\nA\tsrc/old name.ts\r\n`,
    ].join('');

    const entries = parseGitFileHistory(raw, 'src/new name.ts');
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      status: 'renamed',
      pathAtCommit: 'src/new name.ts',
      previousPath: 'src/old name.ts',
      commit: {
        shortHash: 'bbbbbbb',
        subject: 'refactor: rename helper',
        body: 'Moved into core.',
      },
    });
    expect(entries[1]).toMatchObject({
      status: 'added',
      pathAtCommit: 'src/old name.ts',
      previousPath: null,
      commit: {
        shortHash: 'aaaaaaa',
      },
    });
  });
});
