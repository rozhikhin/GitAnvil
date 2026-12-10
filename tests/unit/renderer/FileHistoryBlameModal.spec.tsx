// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FileHistoryBlameModal } from '@renderer/features/history/FileHistoryBlameModal';
import type { FileBlameResultDto, FileDiffDto, FileHistoryResultDto } from '@shared/ipc/schemas';

const historyData: FileHistoryResultDto = {
  filePath: 'src/new-name.ts',
  entries: [
    {
      commit: {
        hash: 'bbbb222233334444',
        shortHash: 'bbbb222',
        parentHashes: ['aaaa111122223333'],
        authorName: 'Elena Vance',
        authorEmail: 'elena@gitanvil.dev',
        authoredAt: '2026-12-09T12:00:00Z',
        subject: 'refactor: rename file',
        body: '',
        refs: [],
      },
      pathAtCommit: 'src/new-name.ts',
      previousPath: 'src/old-name.ts',
      status: 'renamed',
    },
    {
      commit: {
        hash: 'aaaa111122223333',
        shortHash: 'aaaa111',
        parentHashes: [],
        authorName: 'Alex Mercer',
        authorEmail: 'alex@gitanvil.dev',
        authoredAt: '2026-12-08T10:00:00Z',
        subject: 'feat: initial file',
        body: '',
        refs: [],
      },
      pathAtCommit: 'src/old-name.ts',
      previousPath: null,
      status: 'added',
    },
  ],
};

const sampleDiff: FileDiffDto = {
  filePath: 'src/new-name.ts',
  oldPath: 'src/old-name.ts',
  status: 'renamed',
  isBinary: false,
  hunks: [],
  additions: 0,
  deletions: 0,
};

const blameData: FileBlameResultDto = {
  filePath: 'src/new-name.ts',
  commitHash: null,
  lines: [
    {
      lineNumber: 1,
      originalLineNumber: 1,
      commitHash: 'aaaa111122223333',
      shortHash: 'aaaa111',
      authorName: 'Alex Mercer',
      authorEmail: 'alex@gitanvil.dev',
      authoredAt: '2026-12-08T10:00:00Z',
      summary: 'feat: initial file',
      content: 'export const v = 1;',
      isUncommitted: false,
    },
    {
      lineNumber: 2,
      originalLineNumber: 2,
      commitHash: 'aaaa111122223333',
      shortHash: 'aaaa111',
      authorName: 'Alex Mercer',
      authorEmail: 'alex@gitanvil.dev',
      authoredAt: '2026-12-08T10:00:00Z',
      summary: 'feat: initial file',
      content: 'export const k = 2;',
      isUncommitted: false,
    },
    {
      lineNumber: 3,
      originalLineNumber: 3,
      commitHash: '0'.repeat(40),
      shortHash: '0000000',
      authorName: 'Not Committed Yet',
      authorEmail: '',
      authoredAt: '2026-12-09T12:30:00Z',
      summary: 'Uncommitted changes',
      content: 'export const dirty = true;',
      isUncommitted: true,
    },
  ],
};

describe('FileHistoryBlameModal', () => {
  it('renders file history revisions with rename path info, selects revision, and blames at revision', async () => {
    const user = userEvent.setup();
    const onSelectHistoryRevision = vi.fn();
    const onBlameRevision = vi.fn();
    const onSelectTab = vi.fn();

    render(
      <FileHistoryBlameModal
        isOpen={true}
        loading={false}
        activeTab="history"
        filePath="src/new-name.ts"
        commitHash={null}
        history={historyData}
        selectedHistoryHash="bbbb222233334444"
        historyDiff={sampleDiff}
        historyDiffMode="unified"
        blame={blameData}
        onSelectTab={onSelectTab}
        onSelectHistoryRevision={onSelectHistoryRevision}
        onHistoryDiffModeChange={vi.fn()}
        onBlameRevision={onBlameRevision}
        onJumpToCommit={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('src/old-name.ts → src/new-name.ts')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /feat: initial file/i }));
    expect(onSelectHistoryRevision).toHaveBeenCalledWith(historyData.entries[1]);

    const blameBtns = screen.getAllByRole('button', { name: 'Blame' });
    await user.click(blameBtns[1]!);
    expect(onBlameRevision).toHaveBeenCalledWith('src/old-name.ts', 'aaaa111122223333');

    await user.click(screen.getByRole('tab', { name: 'Annotate (Blame)' }));
    expect(onSelectTab).toHaveBeenCalledWith('blame');
  });

  it('renders grouped blame gutter, uncommitted label, and jumps to commit on gutter click', async () => {
    const user = userEvent.setup();
    const onJumpToCommit = vi.fn();

    render(
      <FileHistoryBlameModal
        isOpen={true}
        loading={false}
        activeTab="blame"
        filePath="src/new-name.ts"
        commitHash={null}
        history={historyData}
        selectedHistoryHash={null}
        historyDiff={null}
        historyDiffMode="unified"
        blame={blameData}
        onSelectTab={vi.fn()}
        onSelectHistoryRevision={vi.fn()}
        onHistoryDiffModeChange={vi.fn()}
        onBlameRevision={vi.fn()}
        onJumpToCommit={onJumpToCommit}
        onClose={vi.fn()}
      />,
    );

    // Line 1 & 2 share commit aaaa111 -> only line 1 renders the jump button
    expect(
      screen.getByRole('button', { name: 'Jump to commit aaaa111 (line 1)' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Jump to commit aaaa111 (line 2)' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Uncommitted')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Jump to commit aaaa111 (line 1)' }));
    expect(onJumpToCommit).toHaveBeenCalledWith('aaaa111122223333');
  });

  it('allows resizing file revisions sidebar down to 50px', () => {
    render(
      <FileHistoryBlameModal
        isOpen={true}
        loading={false}
        activeTab="history"
        filePath="src/new-name.ts"
        commitHash={null}
        history={historyData}
        selectedHistoryHash="bbbb222233334444"
        historyDiff={sampleDiff}
        historyDiffMode="unified"
        blame={blameData}
        onSelectTab={vi.fn()}
        onSelectHistoryRevision={vi.fn()}
        onHistoryDiffModeChange={vi.fn()}
        onBlameRevision={vi.fn()}
        onJumpToCommit={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const revisionsAside = screen.getByLabelText('File revisions');
    const handle = screen.getByRole('separator', { name: 'Resize file revisions panel' });
    for (let i = 0; i < 25; i++) {
      fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    }
    expect(revisionsAside.style.width).toBe('50px');
  });
});
