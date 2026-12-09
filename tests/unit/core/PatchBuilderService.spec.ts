import { describe, expect, it } from 'vitest';
import {
  buildSideBySideRows,
  type DiffLine,
  type FileDiff,
} from '@core/changes/domain/entities/FileDiff';
import { buildHunkPatch } from '@core/changes/domain/services/PatchBuilderService';
import { isErr, isOk } from '@shared/kernel/result';

function makeDiff(): FileDiff {
  const lines: DiffLine[] = [
    { kind: 'context', oldLineNumber: 1, newLineNumber: 1, content: 'const a = 1;' },
    { kind: 'delete', oldLineNumber: 2, newLineNumber: null, content: 'const b = 2;' },
    { kind: 'add', oldLineNumber: null, newLineNumber: 2, content: 'const b = 20;' },
    { kind: 'add', oldLineNumber: null, newLineNumber: 3, content: 'const c = 30;' },
    { kind: 'context', oldLineNumber: 3, newLineNumber: 4, content: 'export { a };' },
  ];
  return {
    filePath: 'src/sample.ts',
    oldPath: null,
    status: 'modified',
    isBinary: false,
    additions: 2,
    deletions: 1,
    hunks: [
      {
        header: '@@ -1,3 +1,4 @@',
        oldStart: 1,
        oldLines: 3,
        newStart: 1,
        newLines: 4,
        lines,
        sideBySideRows: buildSideBySideRows(lines),
      },
    ],
  };
}

describe('PatchBuilderService', () => {
  it('builds a complete hunk patch for forward staging', () => {
    const res = buildHunkPatch(makeDiff(), 0, 'forward');
    expect(isOk(res)).toBe(true);
    if (!isOk(res)) return;

    expect(res.value).toBe(
      [
        '--- a/src/sample.ts',
        '+++ b/src/sample.ts',
        '@@ -1,3 +1,4 @@',
        ' const a = 1;',
        '-const b = 2;',
        '+const b = 20;',
        '+const c = 30;',
        ' export { a };',
        '',
      ].join('\n'),
    );
  });

  it('builds a line-level partial forward patch converting unselected deletions to context and omitting unselected additions', () => {
    // Select only line index 3 (+const c = 30;), leaving -const b = 2; as context and omitting +const b = 20;
    const res = buildHunkPatch(makeDiff(), 0, 'forward', [3]);
    expect(isOk(res)).toBe(true);
    if (!isOk(res)) return;

    expect(res.value).toBe(
      [
        '--- a/src/sample.ts',
        '+++ b/src/sample.ts',
        '@@ -1,3 +1,4 @@',
        ' const a = 1;',
        ' const b = 2;',
        '+const c = 30;',
        ' export { a };',
        '',
      ].join('\n'),
    );
  });

  it('builds a line-level partial reverse patch converting unselected additions to context and omitting unselected deletions', () => {
    // Reverse mode (used for unstage / revert): selecting only line index 2 (+const b = 20;)
    // keeps +const c = 30; as context (' const c = 30;') and omits -const b = 2;
    const res = buildHunkPatch(makeDiff(), 0, 'reverse', [2]);
    expect(isOk(res)).toBe(true);
    if (!isOk(res)) return;

    expect(res.value).toBe(
      [
        '--- a/src/sample.ts',
        '+++ b/src/sample.ts',
        '@@ -1,3 +1,4 @@',
        ' const a = 1;',
        '+const b = 20;',
        ' const c = 30;',
        ' export { a };',
        '',
      ].join('\n'),
    );
  });

  it('rejects binary diffs, invalid hunk indices, and context-only or empty line selections', () => {
    const binaryDiff: FileDiff = { ...makeDiff(), isBinary: true };
    expect(isErr(buildHunkPatch(binaryDiff, 0, 'forward'))).toBe(true);
    expect(isErr(buildHunkPatch(makeDiff(), 5, 'forward'))).toBe(true);
    expect(isErr(buildHunkPatch(makeDiff(), 0, 'forward', []))).toBe(true);
    // Line index 0 is a context line
    expect(isErr(buildHunkPatch(makeDiff(), 0, 'forward', [0]))).toBe(true);
  });
});
