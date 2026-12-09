import { describe, expect, it } from 'vitest';
import {
  detectLineEnding,
  hasUnresolvedConflictMarkers,
  parseConflictMarkers,
  restoreLineEndings,
  synthesizeResolvedContent,
} from '@core/changes/domain/services/ConflictParserService';

describe('ConflictParserService', () => {
  it('parses standard 2-way conflict markers with common and conflict segments', () => {
    const raw = [
      'const header = true;',
      '<<<<<<< HEAD',
      'const mode = "ours";',
      'const retries = 3;',
      '=======',
      'const mode = "theirs";',
      '>>>>>>> fix/diff-unicode',
      'const middle = true;',
      '<<<<<<< HEAD',
      'export const v = 1;',
      '=======',
      'export const v = 2;',
      '>>>>>>> fix/diff-unicode',
      'export default v;',
    ].join('\n');

    const parsed = parseConflictMarkers(raw);
    expect(parsed.eol).toBe('\n');
    expect(parsed.oursLabel).toBe('HEAD');
    expect(parsed.theirsLabel).toBe('fix/diff-unicode');
    expect(parsed.segments).toHaveLength(5);
    expect(parsed.segments[0]).toEqual({ kind: 'common', lines: ['const header = true;'] });
    expect(parsed.segments[1]).toEqual({
      kind: 'conflict',
      id: 0,
      oursLabel: 'HEAD',
      theirsLabel: 'fix/diff-unicode',
      baseLines: null,
      oursLines: ['const mode = "ours";', 'const retries = 3;'],
      theirsLines: ['const mode = "theirs";'],
    });
    expect(parsed.segments[2]).toEqual({ kind: 'common', lines: ['const middle = true;'] });
    expect(parsed.segments[3]).toEqual({
      kind: 'conflict',
      id: 1,
      oursLabel: 'HEAD',
      theirsLabel: 'fix/diff-unicode',
      baseLines: null,
      oursLines: ['export const v = 1;'],
      theirsLines: ['export const v = 2;'],
    });
    expect(parsed.segments[4]).toEqual({ kind: 'common', lines: ['export default v;'] });
  });

  it('parses diff3 conflict markers including baseLines', () => {
    const raw = [
      '<<<<<<< HEAD',
      'const timeout = 5000;',
      '||||||| merged common ancestors',
      'const timeout = 1000;',
      '=======',
      'const timeout = 3000;',
      '>>>>>>> feature/tuning',
    ].join('\n');

    const parsed = parseConflictMarkers(raw);
    expect(parsed.segments).toHaveLength(1);
    expect(parsed.segments[0]).toEqual({
      kind: 'conflict',
      id: 0,
      oursLabel: 'HEAD',
      theirsLabel: 'feature/tuning',
      baseLines: ['const timeout = 1000;'],
      oursLines: ['const timeout = 5000;'],
      theirsLines: ['const timeout = 3000;'],
    });
  });

  it('detects CRLF vs LF and restores line endings faithfully', () => {
    const crlf = '<<<<<<< HEAD\r\na = 1;\r\n=======\r\na = 2;\r\n>>>>>>> feat\r\n';
    expect(detectLineEnding(crlf)).toBe('\r\n');
    const parsed = parseConflictMarkers(crlf);
    expect(parsed.eol).toBe('\r\n');

    const synthesized = synthesizeResolvedContent(parsed.segments, { 0: 'theirs' });
    expect(synthesized).toBe('a = 2;\n');
    expect(restoreLineEndings(synthesized, parsed.eol)).toBe('a = 2;\r\n');
    expect(restoreLineEndings('a = 2;\r\nb = 3;\r\n', '\n')).toBe('a = 2;\nb = 3;\n');
  });

  it('synthesizes ours, theirs, both-ours-first, and both-theirs-first across blocks', () => {
    const raw = [
      'top',
      '<<<<<<< HEAD',
      'ours-1',
      '=======',
      'theirs-1',
      '>>>>>>> b1',
      '<<<<<<< HEAD',
      'ours-2',
      '=======',
      'theirs-2',
      '>>>>>>> b1',
      'bottom',
    ].join('\n');

    const { segments } = parseConflictMarkers(raw);
    expect(
      synthesizeResolvedContent(segments, { 0: 'both-ours-first', 1: 'both-theirs-first' }),
    ).toBe(['top', 'ours-1', 'theirs-1', 'theirs-2', 'ours-2', 'bottom'].join('\n'));
  });

  it('detects unresolved conflict marker lines accurately', () => {
    expect(hasUnresolvedConflictMarkers('const clean = true;\n')).toBe(false);
    expect(
      hasUnresolvedConflictMarkers('const a = 1;\n<<<<<<< HEAD\nconst b = 2;\n=======\n'),
    ).toBe(true);
    expect(hasUnresolvedConflictMarkers('const sep = "=======";\n')).toBe(false);
    expect(hasUnresolvedConflictMarkers('=======\n')).toBe(true);
    expect(hasUnresolvedConflictMarkers('>>>>>>> origin/main\n')).toBe(true);
  });
});
