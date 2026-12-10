// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GitLogView } from '@renderer/features/log/GitLogView';
import type { CommitDetailsDto, CommitGraphRowDto } from '@shared/ipc/schemas';

const rows: CommitGraphRowDto[] = [
  {
    commit: {
      hash: 'aaaa1111bbbb2222',
      shortHash: 'aaaa111',
      parentHashes: ['bbbb2222cccc3333'],
      authorName: 'Alex Mercer',
      authorEmail: 'alex@gitanvil.dev',
      authoredAt: '2026-12-09T12:00:00Z',
      subject: 'feat: render SVG DAG',
      body: 'Details body',
      refs: [{ name: 'main', kind: 'head' }],
    },
    lane: 0,
    colorIndex: 0,
    hasIncomingEdge: false,
    activeLanes: [0],
    passThroughLanes: [],
    convergedFromLanes: [],
    convergedFromSlots: [],
    edgesToParents: [
      {
        fromLane: 0,
        toLane: 0,
        colorIndex: 0,
        kind: 'straight',
        targetHash: 'bbbb2222cccc3333',
      },
    ],
  },
  {
    commit: {
      hash: 'bbbb2222cccc3333',
      shortHash: 'bbbb222',
      parentHashes: ['cccc3333dddd4444'],
      authorName: 'Marcus Chen',
      authorEmail: 'marcus@gitanvil.dev',
      authoredAt: '2026-12-08T15:00:00Z',
      subject: 'fix: diff hunk reset',
      body: '',
      refs: [],
    },
    lane: 0,
    colorIndex: 0,
    hasIncomingEdge: true,
    activeLanes: [0],
    passThroughLanes: [],
    convergedFromLanes: [],
    convergedFromSlots: [],
    edgesToParents: [
      {
        fromLane: 0,
        toLane: 0,
        colorIndex: 0,
        kind: 'straight',
        targetHash: 'cccc3333dddd4444',
      },
    ],
  },
  {
    commit: {
      hash: 'cccc3333dddd4444',
      shortHash: 'cccc333',
      parentHashes: [],
      authorName: 'Elena Vance',
      authorEmail: 'elena@gitanvil.dev',
      authoredAt: '2026-12-08T10:00:00Z',
      subject: 'chore: initial commit',
      body: '',
      refs: [],
    },
    lane: 0,
    colorIndex: 0,
    hasIncomingEdge: true,
    activeLanes: [],
    passThroughLanes: [],
    convergedFromLanes: [],
    convergedFromSlots: [],
    edgesToParents: [],
  },
];

const details: CommitDetailsDto = {
  commit: rows[0]!.commit,
  changedFiles: [
    {
      path: 'src/CommitGraphSvg.tsx',
      oldPath: null,
      status: 'added',
      staged: true,
      unstaged: false,
      insertions: 40,
      deletions: 0,
    },
  ],
};

describe('GitLogView', () => {
  it('renders commit rows, ref pills, commit details, and supports multi-step ArrowDown keyboard navigation', async () => {
    const user = userEvent.setup();
    const onSelectCommit = vi.fn();
    const onFilterChange = vi.fn();
    const onSelectCommitFile = vi.fn();

    render(
      <GitLogView
        rows={rows}
        maxGraphLanes={1}
        filter={{}}
        selectedCommitHash="aaaa1111bbbb2222"
        commitDetails={details}
        selectedDiffFile={null}
        activeDiff={null}
        diffViewMode="unified"
        onFilterChange={onFilterChange}
        onSelectCommit={onSelectCommit}
        onSelectCommitFile={onSelectCommitFile}
        onDiffModeChange={vi.fn()}
      />,
    );

    expect(screen.getAllByText('feat: render SVG DAG').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('main').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('aaaa1111bbbb2222')).toBeInTheDocument();
    expect(screen.getByText('Author')).toBeInTheDocument();
    expect(screen.getByText('Hash')).toBeInTheDocument();
    expect(screen.getByText('CommitGraphSvg.tsx')).toBeInTheDocument();

    // Two consecutive ArrowDown presses move DOM focus and selection row 0 -> row 1 -> row 2
    const tableRows = screen.getAllByRole('row');
    tableRows[0]!.focus();
    await user.keyboard('{ArrowDown}');
    expect(onSelectCommit).toHaveBeenNthCalledWith(1, 'bbbb2222cccc3333');
    expect(document.activeElement).toBe(tableRows[1]);

    await user.keyboard('{ArrowDown}');
    expect(onSelectCommit).toHaveBeenNthCalledWith(2, 'cccc3333dddd4444');
    expect(document.activeElement).toBe(tableRows[2]);

    await user.click(screen.getByText('CommitGraphSvg.tsx'));
    expect(onSelectCommitFile).toHaveBeenCalledWith('src/CommitGraphSvg.tsx', 'aaaa1111bbbb2222');

    await user.type(screen.getByLabelText('Search commits'), 'dag');
    await vi.waitFor(() => {
      expect(onFilterChange).toHaveBeenCalledWith({ query: 'dag' });
    });
  });

  it('triggers Checkout, New Branch, and Cherry-Pick actions for the selected commit', async () => {
    const user = userEvent.setup();
    const onCheckoutCommit = vi.fn();
    const onCreateBranchFromCommit = vi.fn();
    const onCherryPickCommit = vi.fn();
    const onInteractiveRebaseFromCommit = vi.fn();

    render(
      <GitLogView
        rows={rows}
        maxGraphLanes={1}
        filter={{}}
        selectedCommitHash="aaaa1111bbbb2222"
        commitDetails={details}
        selectedDiffFile={null}
        activeDiff={null}
        diffViewMode="unified"
        onFilterChange={vi.fn()}
        onSelectCommit={vi.fn()}
        onSelectCommitFile={vi.fn()}
        onDiffModeChange={vi.fn()}
        onCheckoutCommit={onCheckoutCommit}
        onCreateBranchFromCommit={onCreateBranchFromCommit}
        onCherryPickCommit={onCherryPickCommit}
        onInteractiveRebaseFromCommit={onInteractiveRebaseFromCommit}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Checkout commit' }));
    expect(onCheckoutCommit).toHaveBeenCalledWith('aaaa1111bbbb2222');

    await user.click(screen.getByRole('button', { name: 'New branch here' }));
    expect(onCreateBranchFromCommit).toHaveBeenCalledWith('aaaa1111bbbb2222');

    await user.click(screen.getByRole('button', { name: 'Cherry-pick commit' }));
    expect(onCherryPickCommit).toHaveBeenCalledWith('aaaa1111bbbb2222');

    await user.click(screen.getByRole('button', { name: 'Interactive rebase from commit' }));
    expect(onInteractiveRebaseFromCommit).toHaveBeenCalledWith('aaaa1111bbbb2222');

    // Also verify row right-click context menu
    const tableRows = screen.getAllByRole('row');
    fireEvent.contextMenu(tableRows[1]!, { clientX: 40, clientY: 80 });
    expect(screen.getByRole('menu', { name: 'Commit actions' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Cherry-Pick Commit' }));
    expect(onCherryPickCommit).toHaveBeenCalledWith('bbbb2222cccc3333');
  });

  it('auto-triggers near-bottom pagination once per loaded size and supports manual Load more commits fallback', async () => {
    const user = userEvent.setup();
    const onLoadMore = vi.fn();

    const { rerender } = render(
      <GitLogView
        rows={rows}
        maxGraphLanes={1}
        filter={{}}
        selectedCommitHash="aaaa1111bbbb2222"
        commitDetails={details}
        selectedDiffFile={null}
        activeDiff={null}
        diffViewMode="unified"
        hasMore={true}
        loadingMore={false}
        onLoadMore={onLoadMore}
        onFilterChange={vi.fn()}
        onSelectCommit={vi.fn()}
        onSelectCommitFile={vi.fn()}
        onDiffModeChange={vi.fn()}
      />,
    );

    expect(screen.getByText('3+ commits')).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(onLoadMore).toHaveBeenCalledTimes(1);
    });

    const loadMoreBtn = screen.getByRole('button', { name: 'Load more commits' });
    await user.click(loadMoreBtn);
    expect(onLoadMore).toHaveBeenCalledTimes(2);

    rerender(
      <GitLogView
        rows={rows}
        maxGraphLanes={1}
        filter={{}}
        selectedCommitHash="aaaa1111bbbb2222"
        commitDetails={details}
        selectedDiffFile={null}
        activeDiff={null}
        diffViewMode="unified"
        hasMore={true}
        loadingMore={true}
        onLoadMore={onLoadMore}
        onFilterChange={vi.fn()}
        onSelectCommit={vi.fn()}
        onSelectCommitFile={vi.fn()}
        onDiffModeChange={vi.fn()}
      />,
    );
    expect(screen.getByText('Loading more commits...')).toBeInTheDocument();
  });

  it('allows resizing details panel down to 50px width and 10% height, and scales row height with uiFontSize', () => {
    render(
      <GitLogView
        rows={rows}
        maxGraphLanes={1}
        filter={{}}
        selectedCommitHash="aaaa1111bbbb2222"
        commitDetails={details}
        selectedDiffFile={null}
        activeDiff={null}
        diffViewMode="unified"
        uiFontSize={19}
        onFilterChange={vi.fn()}
        onSelectCommit={vi.fn()}
        onSelectCommitFile={vi.fn()}
        onDiffModeChange={vi.fn()}
      />,
    );

    const firstRow = screen.getAllByRole('row')[0]!;
    expect(Number.parseInt(firstRow.style.height, 10)).toBeGreaterThan(28);

    const detailsHandle = screen.getByRole('separator', { name: 'Resize commit details panel' });
    const detailsAside = detailsHandle.nextElementSibling as HTMLElement;
    for (let i = 0; i < 25; i++) {
      fireEvent.keyDown(detailsHandle, { key: 'ArrowRight' });
    }
    expect(detailsAside.style.width).toBe('50px');

    const verticalSplit = screen.getByRole('separator', { name: 'Resize commit details and diff' });
    const detailsTopPane = verticalSplit.previousElementSibling as HTMLElement;
    for (let i = 0; i < 20; i++) {
      fireEvent.keyDown(verticalSplit, { key: 'ArrowUp' });
    }
    expect(detailsTopPane.style.height).toBe('10%');
  });
});
