// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ShelfPanel } from '@renderer/features/shelf/ShelfPanel';
import type { FileDiffDto, ShelfEntryDto } from '@shared/ipc/schemas';

const entries: ShelfEntryDto[] = [
  {
    id: 'shelf-1',
    name: 'WIP: 3-way merge',
    branchName: 'feature/merge',
    createdAt: '2026-12-09T10:00:00Z',
    files: [
      {
        path: 'src/merge.ts',
        oldPath: null,
        status: 'added',
        staged: false,
        unstaged: true,
        insertions: 45,
        deletions: 0,
      },
    ],
  },
  {
    id: 'shelf-2',
    name: 'Experiment: virtual log',
    branchName: 'main',
    createdAt: '2026-12-08T14:00:00Z',
    files: [
      {
        path: 'src/log.tsx',
        oldPath: null,
        status: 'modified',
        staged: false,
        unstaged: true,
        insertions: 10,
        deletions: 3,
      },
    ],
  },
];

describe('ShelfPanel', () => {
  it('renders empty state cleanly', () => {
    render(<ShelfPanel entries={[]} />);
    expect(
      screen.getByText('No shelved or stashed patches in this repository'),
    ).toBeInTheDocument();
  });

  it('lists shelved entries, switches patch on click, and previews selected file diff', async () => {
    const user = userEvent.setup();
    const onSelectFile = vi.fn();
    const sampleDiff: FileDiffDto = {
      filePath: 'src/merge.ts',
      oldPath: null,
      status: 'added',
      isBinary: false,
      additions: 1,
      deletions: 0,
      hunks: [
        {
          header: '@@ -0,0 +1,1 @@',
          oldStart: 0,
          oldLines: 0,
          newStart: 1,
          newLines: 1,
          lines: [
            { kind: 'add', oldLineNumber: null, newLineNumber: 1, content: 'export const x = 1;' },
          ],
          sideBySideRows: [
            {
              left: null,
              right: {
                kind: 'add',
                oldLineNumber: null,
                newLineNumber: 1,
                content: 'export const x = 1;',
              },
            },
          ],
        },
      ],
    };

    render(
      <ShelfPanel
        entries={entries}
        selectedFilePath="src/merge.ts"
        activeDiff={sampleDiff}
        diffViewMode="unified"
        onSelectFile={onSelectFile}
        onDiffModeChange={vi.fn()}
      />,
    );

    expect(screen.getByText('merge.ts')).toBeInTheDocument();
    expect(screen.getByText('export const x = 1;')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /merge\.ts/i }));
    expect(onSelectFile).toHaveBeenCalledWith('shelf-1', 'src/merge.ts');

    await user.click(screen.getByRole('button', { name: /Experiment: virtual log/i }));
    expect(screen.getByText('log.tsx')).toBeInTheDocument();
  });

  it('creates, applies, pops, and drops shelf entries interactively', async () => {
    const user = userEvent.setup();
    const onCreateShelf = vi.fn().mockResolvedValue(true);
    const onApplyShelf = vi.fn().mockResolvedValue(true);
    const onDropShelf = vi.fn().mockResolvedValue(true);

    render(
      <ShelfPanel
        entries={entries}
        onCreateShelf={onCreateShelf}
        onApplyShelf={onApplyShelf}
        onDropShelf={onDropShelf}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'New shelf' }));
    await user.type(screen.getByLabelText('Shelf name'), 'WIP: cleanup');
    await user.click(screen.getByRole('button', { name: 'Shelve' }));
    expect(onCreateShelf).toHaveBeenCalledWith('WIP: cleanup', true);

    await user.click(screen.getByRole('button', { name: 'Apply shelf' }));
    expect(onApplyShelf).toHaveBeenCalledWith('shelf-1', false);

    await user.click(screen.getByRole('button', { name: 'Pop shelf' }));
    expect(onApplyShelf).toHaveBeenCalledWith('shelf-1', true);

    await user.click(screen.getByRole('button', { name: 'Drop shelf' }));
    expect(onDropShelf).toHaveBeenCalledWith('shelf-1');
  });

  it('allows shrinking both shelf list and shelf files panes down to 50px', () => {
    render(<ShelfPanel entries={entries} />);

    const listHandle = screen.getByRole('separator', { name: 'Resize shelf list' });
    const listAside = listHandle.previousElementSibling as HTMLElement;
    for (let i = 0; i < 20; i++) {
      fireEvent.keyDown(listHandle, { key: 'ArrowLeft' });
    }
    expect(listAside.style.width).toBe('50px');

    const filesHandle = screen.getByRole('separator', { name: 'Resize shelf diff viewer' });
    const filesSection = filesHandle.previousElementSibling as HTMLElement;
    for (let i = 0; i < 20; i++) {
      fireEvent.keyDown(filesHandle, { key: 'ArrowLeft' });
    }
    expect(filesSection.style.width).toBe('50px');
  });
});
