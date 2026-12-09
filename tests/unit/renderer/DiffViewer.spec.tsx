// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DiffViewer } from '@renderer/features/diff/DiffViewer';
import type { FileDiffDto } from '@shared/ipc/schemas';

const sampleDiff: FileDiffDto = {
  filePath: 'src/core/DagLayoutService.ts',
  oldPath: null,
  status: 'modified',
  isBinary: false,
  additions: 1,
  deletions: 1,
  hunks: [
    {
      header: '@@ -10,3 +10,3 @@ export class DagLayoutService',
      oldStart: 10,
      oldLines: 3,
      newStart: 10,
      newLines: 3,
      lines: [
        { kind: 'context', oldLineNumber: 10, newLineNumber: 10, content: 'const lane = 0;' },
        { kind: 'delete', oldLineNumber: 11, newLineNumber: null, content: 'return lane;' },
        { kind: 'add', oldLineNumber: null, newLineNumber: 11, content: 'return lane + 1;' },
      ],
      sideBySideRows: [
        {
          left: {
            kind: 'context',
            oldLineNumber: 10,
            newLineNumber: 10,
            content: 'const lane = 0;',
          },
          right: {
            kind: 'context',
            oldLineNumber: 10,
            newLineNumber: 10,
            content: 'const lane = 0;',
          },
        },
        {
          left: { kind: 'delete', oldLineNumber: 11, newLineNumber: null, content: 'return lane;' },
          right: {
            kind: 'add',
            oldLineNumber: null,
            newLineNumber: 11,
            content: 'return lane + 1;',
          },
        },
      ],
    },
  ],
};

describe('DiffViewer', () => {
  it('renders unified diff lines, stats, and toggles to Side-by-Side', async () => {
    const user = userEvent.setup();
    const onModeChange = vi.fn();

    render(<DiffViewer diff={sampleDiff} mode="unified" onModeChange={onModeChange} />);

    expect(screen.getByText('src/core/DagLayoutService.ts')).toBeInTheDocument();
    expect(screen.getByText('+1')).toBeInTheDocument();
    expect(screen.getByText('-1')).toBeInTheDocument();
    expect(screen.getByText('return lane + 1;')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Side-by-Side/i }));
    expect(onModeChange).toHaveBeenCalledWith('side-by-side');
  });

  it('renders aligned rows in Side-by-Side mode', () => {
    render(<DiffViewer diff={sampleDiff} mode="side-by-side" onModeChange={vi.fn()} />);
    expect(screen.getByText('return lane;')).toBeInTheDocument();
    expect(screen.getByText('return lane + 1;')).toBeInTheDocument();
  });

  it('resets active hunk index to 1/N when switching to a different file diff', async () => {
    const user = userEvent.setup();
    const makeHunk = (i: number) => ({
      header: `@@ -${i},1 +${i},1 @@`,
      oldStart: i,
      oldLines: 1,
      newStart: i,
      newLines: 1,
      lines: [
        { kind: 'add' as const, oldLineNumber: null, newLineNumber: i, content: `line ${i}` },
      ],
      sideBySideRows: [
        {
          left: null,
          right: {
            kind: 'add' as const,
            oldLineNumber: null,
            newLineNumber: i,
            content: `line ${i}`,
          },
        },
      ],
    });

    const diff4: FileDiffDto = {
      ...sampleDiff,
      filePath: 'src/four.ts',
      hunks: [makeHunk(1), makeHunk(2), makeHunk(3), makeHunk(4)],
    };
    const diff2: FileDiffDto = {
      ...sampleDiff,
      filePath: 'src/two.ts',
      hunks: [makeHunk(1), makeHunk(2)],
    };

    const { rerender } = render(<DiffViewer diff={diff4} mode="unified" onModeChange={vi.fn()} />);
    await user.click(screen.getByLabelText('Next hunk'));
    await user.click(screen.getByLabelText('Next hunk'));
    await user.click(screen.getByLabelText('Next hunk'));
    expect(screen.getByText('4/4')).toBeInTheDocument();

    rerender(<DiffViewer diff={diff2} mode="unified" onModeChange={vi.fn()} />);
    expect(screen.getByText('1/2')).toBeInTheDocument();
  });
});
