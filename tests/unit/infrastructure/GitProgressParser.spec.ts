import { describe, expect, it } from 'vitest';
import { parseGitProgressLine } from '@infra/git/parsers/GitProgressParser';

describe('GitProgressParser', () => {
  it('parses Counting, Compressing, Receiving, Resolving, and Writing progress lines', () => {
    expect(parseGitProgressLine('remote: Counting objects: 100% (12/12), done.')).toEqual({
      phase: 'Counting objects',
      percent: 100,
    });

    expect(parseGitProgressLine('Compressing objects:  50% (4/8)')).toEqual({
      phase: 'Compressing objects',
      percent: 50,
    });

    expect(parseGitProgressLine('Receiving objects:  75% (15/20), 12.00 KiB | 1.2 MiB/s')).toEqual({
      phase: 'Receiving objects',
      percent: 75,
    });

    expect(parseGitProgressLine('Resolving deltas: 100% (3/3), done.')).toEqual({
      phase: 'Resolving deltas',
      percent: 100,
    });

    expect(parseGitProgressLine('Writing objects:  20% (1/5)')).toEqual({
      phase: 'Writing objects',
      percent: 20,
    });
  });

  it('parses count-only lines without percentage and ignores non-progress noise', () => {
    expect(parseGitProgressLine('remote: Counting objects: 14')).toEqual({
      phase: 'Counting objects',
      percent: null,
    });

    expect(parseGitProgressLine('From https://github.com/gitanvil/gitanvil')).toBeNull();
    expect(parseGitProgressLine('   ')).toBeNull();
  });
});
