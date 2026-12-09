import { describe, expect, it } from 'vitest';
import { parseGitDiff } from '@infra/git/parsers/GitDiffParser';

describe('GitDiffParser', () => {
  it('parses unified diff hunks, line numbers, stats, and aligned side-by-side rows', () => {
    const rawDiff = [
      'diff --git a/src/example.ts b/src/example.ts',
      'index 1111111..2222222 100644',
      '--- a/src/example.ts',
      '+++ b/src/example.ts',
      '@@ -1,4 +1,5 @@ export function greet() {',
      ' const prefix = "Hello";',
      '-const name = "World";',
      '+const name = "GitAnvil";',
      '+const suffix = "!";',
      ' return `${prefix} ${name}`;',
      ' }',
    ].join('\n');

    const diff = parseGitDiff('src/example.ts', rawDiff, 'modified');

    expect(diff.filePath).toBe('src/example.ts');
    expect(diff.isBinary).toBe(false);
    expect(diff.additions).toBe(2);
    expect(diff.deletions).toBe(1);
    expect(diff.hunks).toHaveLength(1);

    const hunk = diff.hunks[0]!;
    expect(hunk.oldStart).toBe(1);
    expect(hunk.newStart).toBe(1);
    expect(hunk.lines).toHaveLength(6);

    // Side-by-side pairs delete with first add, and pads second add on the right
    expect(hunk.sideBySideRows).toHaveLength(5);
    expect(hunk.sideBySideRows[1]?.left?.content).toBe('const name = "World";');
    expect(hunk.sideBySideRows[1]?.right?.content).toBe('const name = "GitAnvil";');
    expect(hunk.sideBySideRows[2]?.left).toBeNull();
    expect(hunk.sideBySideRows[2]?.right?.content).toBe('const suffix = "!";');
  });

  it('detects binary diffs cleanly', () => {
    const rawDiff = [
      'diff --git a/icon.png b/icon.png',
      'Binary files a/icon.png and b/icon.png differ',
    ].join('\n');

    const diff = parseGitDiff('icon.png', rawDiff, 'modified');
    expect(diff.isBinary).toBe(true);
    expect(diff.hunks).toEqual([]);
  });
});
