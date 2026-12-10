// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CommitPanel } from '@renderer/features/commit/CommitPanel';
import type { ChangelistDto } from '@shared/ipc/schemas';

const changelists: ChangelistDto[] = [
  {
    id: 'default',
    name: 'Default Changelist',
    isDefault: true,
    isActive: true,
    comment: '',
    files: [
      {
        path: 'src/a.ts',
        oldPath: null,
        status: 'modified',
        staged: false,
        unstaged: true,
        insertions: 3,
        deletions: 1,
      },
    ],
  },
  {
    id: 'ui',
    name: 'UI Polish',
    isDefault: false,
    isActive: false,
    comment: '',
    files: [
      {
        path: 'src/b.tsx',
        oldPath: null,
        status: 'added',
        staged: true,
        unstaged: false,
        insertions: 12,
        deletions: 0,
      },
    ],
  },
];

describe('CommitPanel', () => {
  it('renders changelists, validates empty message, creates changelist, and commits checked files', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn().mockResolvedValue(true);
    const onCreateChangelist = vi.fn().mockResolvedValue(true);
    const onDeleteChangelist = vi.fn().mockResolvedValue(undefined);

    render(
      <CommitPanel
        changelists={changelists}
        selectedDiffFile="src/a.ts"
        activeDiff={null}
        diffViewMode="side-by-side"
        loading={false}
        onSelectFile={vi.fn()}
        onDiffModeChange={vi.fn()}
        onCreateChangelist={onCreateChangelist}
        onMoveFile={vi.fn().mockResolvedValue(undefined)}
        onSetActiveChangelist={vi.fn().mockResolvedValue(undefined)}
        onDeleteChangelist={onDeleteChangelist}
        onCommit={onCommit}
      />,
    );

    expect(screen.getAllByText('Default Changelist').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('UI Polish').length).toBeGreaterThanOrEqual(1);

    // Default Changelist cannot be deleted, custom changelist can
    expect(screen.queryByLabelText('Delete changelist Default Changelist')).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('Delete changelist UI Polish'));
    expect(onDeleteChangelist).toHaveBeenCalledWith('ui');

    // Group checkbox toggles all files inside Default Changelist
    await user.click(screen.getByLabelText('Toggle all files in Default Changelist'));
    expect(screen.getByRole('button', { name: /Commit \(1\)/i })).toBeInTheDocument();
    await user.click(screen.getByLabelText('Toggle all files in Default Changelist'));
    expect(screen.getByRole('button', { name: /Commit \(2\)/i })).toBeInTheDocument();

    // Attempt empty submit shows validation error
    await user.click(screen.getByRole('button', { name: /Commit \(2\)/i }));
    expect(screen.getByText('Please enter a commit message')).toBeInTheDocument();
    expect(onCommit).not.toHaveBeenCalled();

    // Create new changelist
    await user.click(screen.getByRole('button', { name: /New Changelist/i }));
    await user.type(screen.getByLabelText('New changelist name'), 'Refactor');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(onCreateChangelist).toHaveBeenCalledWith('Refactor');

    // Uncheck one file and commit
    await user.click(screen.getByLabelText('Select src/b.tsx'));
    await user.type(screen.getByLabelText('Commit message'), 'feat: refine diff panel');
    await user.click(screen.getByRole('button', { name: /Commit \(1\)/i }));

    expect(onCommit).toHaveBeenCalledWith('feat: refine diff panel', ['src/a.ts'], false);
  });

  it('preserves zero checked files across changelist creation, supports Ctrl+Enter, and pre-fills Amend', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn().mockResolvedValue(true);
    const onCreateChangelist = vi.fn().mockResolvedValue(true);

    const { rerender } = render(
      <CommitPanel
        changelists={changelists}
        selectedDiffFile="src/a.ts"
        activeDiff={null}
        diffViewMode="side-by-side"
        loading={false}
        headCommitSubject="feat: previous head commit"
        headCommitBody="Detailed head body"
        onSelectFile={vi.fn()}
        onDiffModeChange={vi.fn()}
        onCreateChangelist={onCreateChangelist}
        onMoveFile={vi.fn().mockResolvedValue(undefined)}
        onSetActiveChangelist={vi.fn().mockResolvedValue(undefined)}
        onCommit={onCommit}
      />,
    );

    // Uncheck both changelists -> Commit (0) becomes disabled
    await user.click(screen.getByLabelText('Toggle all files in Default Changelist'));
    await user.click(screen.getByLabelText('Toggle all files in UI Polish'));
    const commitBtn = screen.getByRole('button', { name: /Commit \(0\)/i });
    expect(commitBtn).toBeDisabled();

    // Rerender with a newly added empty changelist -> checked files must remain 0
    rerender(
      <CommitPanel
        changelists={[
          ...changelists,
          { id: 'extra', name: 'Extra', isDefault: false, isActive: false, comment: '', files: [] },
        ]}
        selectedDiffFile="src/a.ts"
        activeDiff={null}
        diffViewMode="side-by-side"
        loading={false}
        headCommitSubject="feat: previous head commit"
        headCommitBody="Detailed head body"
        onSelectFile={vi.fn()}
        onDiffModeChange={vi.fn()}
        onCreateChangelist={onCreateChangelist}
        onMoveFile={vi.fn().mockResolvedValue(undefined)}
        onSetActiveChangelist={vi.fn().mockResolvedValue(undefined)}
        onCommit={onCommit}
      />,
    );
    expect(screen.getByRole('button', { name: /Commit \(0\)/i })).toBeDisabled();

    // Toggling Amend pre-fills HEAD subject & body and enables Commit even with 0 files
    await user.click(screen.getByLabelText('Amend last commit'));
    const textarea = screen.getByLabelText('Commit message') as HTMLTextAreaElement;
    expect(textarea.value).toBe('feat: previous head commit\n\nDetailed head body');
    expect(screen.getByRole('button', { name: /Amend Commit/i })).toBeEnabled();

    // Ctrl+Enter submits amend commit
    textarea.focus();
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(onCommit).toHaveBeenCalledWith(
      'feat: previous head commit\n\nDetailed head body',
      [],
      true,
    );
  });

  it('displays Staged badge for staged files and supports Shelve Checked action', async () => {
    const user = userEvent.setup();
    const onShelveFiles = vi.fn().mockResolvedValue(true);

    render(
      <CommitPanel
        changelists={changelists}
        selectedDiffFile="src/a.ts"
        activeDiff={null}
        diffViewMode="side-by-side"
        loading={false}
        onSelectFile={vi.fn()}
        onDiffModeChange={vi.fn()}
        onCreateChangelist={vi.fn().mockResolvedValue(true)}
        onMoveFile={vi.fn().mockResolvedValue(undefined)}
        onSetActiveChangelist={vi.fn().mockResolvedValue(undefined)}
        onCommit={vi.fn().mockResolvedValue(true)}
        onShelveFiles={onShelveFiles}
      />,
    );

    expect(screen.getByText('Staged')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Shelve Checked' }));
    expect(onShelveFiles).toHaveBeenCalledWith(['src/a.ts', 'src/b.tsx']);
  });

  it('renders Resolve... button for conflicted files and invokes onResolveConflict', async () => {
    const user = userEvent.setup();
    const onResolveConflict = vi.fn();
    const conflictedLists: ChangelistDto[] = [
      {
        id: 'default',
        name: 'Default Changelist',
        isDefault: true,
        isActive: true,
        comment: '',
        files: [
          {
            path: 'src/conflict.ts',
            oldPath: null,
            status: 'conflicted',
            staged: false,
            unstaged: true,
            insertions: null,
            deletions: null,
          },
        ],
      },
    ];

    render(
      <CommitPanel
        changelists={conflictedLists}
        selectedDiffFile="src/conflict.ts"
        activeDiff={null}
        diffViewMode="side-by-side"
        loading={false}
        onSelectFile={vi.fn()}
        onDiffModeChange={vi.fn()}
        onResolveConflict={onResolveConflict}
        onCreateChangelist={vi.fn().mockResolvedValue(true)}
        onMoveFile={vi.fn().mockResolvedValue(undefined)}
        onSetActiveChangelist={vi.fn().mockResolvedValue(undefined)}
        onCommit={vi.fn().mockResolvedValue(true)}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Resolve...' }));
    expect(onResolveConflict).toHaveBeenCalledWith('src/conflict.ts');
  });

  it('allows shrinking CommitPanel sidebar down to 50px', () => {
    render(
      <CommitPanel
        changelists={changelists}
        selectedDiffFile="src/a.ts"
        activeDiff={null}
        diffViewMode="side-by-side"
        loading={false}
        onSelectFile={vi.fn()}
        onDiffModeChange={vi.fn()}
        onCreateChangelist={vi.fn().mockResolvedValue(true)}
        onMoveFile={vi.fn().mockResolvedValue(undefined)}
        onSetActiveChangelist={vi.fn().mockResolvedValue(undefined)}
        onCommit={vi.fn().mockResolvedValue(true)}
      />,
    );

    const sidebar = screen.getByLabelText('Commit Panel');
    const handle = screen.getByRole('separator', { name: 'Resize commit panel' });
    for (let i = 0; i < 25; i++) {
      fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    }
    expect(sidebar.style.width).toBe('50px');
  });
});
