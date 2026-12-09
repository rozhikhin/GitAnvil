// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SubmodulesWorktreesPanel } from '@renderer/features/workspace/SubmodulesWorktreesPanel';
import type { BranchDto, SubmoduleInfoDto, WorktreeInfoDto } from '@shared/ipc/schemas';

describe('SubmodulesWorktreesPanel', () => {
  const branches: BranchDto[] = [
    {
      name: 'main',
      fullName: 'refs/heads/main',
      kind: 'local',
      isHead: true,
      upstream: null,
      ahead: 0,
      behind: 0,
      lastCommitHash: 'aaaa111',
      isFavorite: true,
    },
  ];

  const submodules: SubmoduleInfoDto[] = [
    {
      name: 'design-tokens',
      path: 'libs/design-tokens',
      url: 'https://github.com/gitanvil/design-tokens.git',
      commitHash: '1111222233334444555566667777888899990000',
      shortHash: '1111222',
      state: 'clean',
      describe: 'v1.0.0',
    },
    {
      name: 'git-fixtures',
      path: 'libs/git-fixtures',
      url: 'https://github.com/gitanvil/git-fixtures.git',
      commitHash: '2222333344445555666677778888999900001111',
      shortHash: '2222333',
      state: 'uninitialized',
      describe: null,
    },
  ];

  const worktrees: WorktreeInfoDto[] = [
    {
      path: '/repos/GitAnvil',
      name: 'GitAnvil',
      headCommitHash: 'aaaa111122223333444455556666777788889999',
      shortHash: 'aaaa111',
      branch: 'main',
      isBare: false,
      isDetached: false,
      isMain: true,
      isCurrent: true,
      isLocked: false,
      lockReason: null,
      isPrunable: false,
      prunableReason: null,
    },
    {
      path: '/repos/GitAnvil-wt-release',
      name: 'GitAnvil-wt-release',
      headCommitHash: 'bbbb222233334444555566667777888899990000',
      shortHash: 'bbbb222',
      branch: 'release/0.2',
      isBare: false,
      isDetached: false,
      isMain: false,
      isCurrent: false,
      isLocked: false,
      lockReason: null,
      isPrunable: false,
      prunableReason: null,
    },
  ];

  it('triggers submodule init, update, and open actions', async () => {
    const user = userEvent.setup();
    const onInitSubmodule = vi.fn().mockResolvedValue(true);
    const onUpdateSubmodule = vi.fn().mockResolvedValue(true);
    const onOpenSubmodule = vi.fn().mockResolvedValue(undefined);

    render(
      <SubmodulesWorktreesPanel
        repoPath="/repos/GitAnvil"
        branches={branches}
        submodules={submodules}
        worktrees={worktrees}
        submodulesLoading={false}
        worktreesLoading={false}
        onRefresh={vi.fn().mockResolvedValue(undefined)}
        onInitSubmodule={onInitSubmodule}
        onUpdateSubmodule={onUpdateSubmodule}
        onOpenSubmodule={onOpenSubmodule}
        onAddWorktree={vi.fn().mockResolvedValue(true)}
        onRemoveWorktree={vi.fn().mockResolvedValue({ ok: true })}
        onSwitchWorktree={vi.fn().mockResolvedValue(undefined)}
        onBrowseDirectory={vi.fn().mockResolvedValue(null)}
      />,
    );

    expect(screen.getByText('libs/design-tokens')).toBeInTheDocument();
    expect(screen.getByText('libs/git-fixtures')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open libs/git-fixtures' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Init libs/git-fixtures' }));
    expect(onInitSubmodule).toHaveBeenCalledWith('libs/git-fixtures');

    await user.click(screen.getByRole('button', { name: /Update \(--init --recursive\)/i }));
    expect(onUpdateSubmodule).toHaveBeenCalledWith({ init: true, recursive: true });

    await user.click(screen.getByRole('button', { name: 'Open libs/design-tokens' }));
    expect(onOpenSubmodule).toHaveBeenCalledWith('/repos/GitAnvil/libs/design-tokens');
  });

  it('adds worktrees, switches active worktree, and escalates dirty removal to --force', async () => {
    const user = userEvent.setup();
    const onAddWorktree = vi.fn().mockResolvedValue(true);
    const onSwitchWorktree = vi.fn().mockResolvedValue(undefined);
    const onRemoveWorktree = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        errorCode: 'DIRTY_WORKING_TREE',
        errorMessage: 'Worktree contains modified or untracked files',
      })
      .mockResolvedValueOnce({ ok: true });

    render(
      <SubmodulesWorktreesPanel
        repoPath="/repos/GitAnvil"
        branches={branches}
        submodules={submodules}
        worktrees={worktrees}
        submodulesLoading={false}
        worktreesLoading={false}
        onRefresh={vi.fn().mockResolvedValue(undefined)}
        onInitSubmodule={vi.fn().mockResolvedValue(true)}
        onUpdateSubmodule={vi.fn().mockResolvedValue(true)}
        onOpenSubmodule={vi.fn().mockResolvedValue(undefined)}
        onAddWorktree={onAddWorktree}
        onRemoveWorktree={onRemoveWorktree}
        onSwitchWorktree={onSwitchWorktree}
        onBrowseDirectory={vi.fn().mockResolvedValue('/repos/wt-browsed')}
      />,
    );

    expect(screen.getByRole('button', { name: 'Switch to GitAnvil' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove GitAnvil' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Switch to GitAnvil-wt-release' }));
    expect(onSwitchWorktree).toHaveBeenCalledWith('/repos/GitAnvil-wt-release');

    await user.click(screen.getByRole('button', { name: 'Remove GitAnvil-wt-release' }));
    expect(onRemoveWorktree).toHaveBeenNthCalledWith(1, '/repos/GitAnvil-wt-release', false);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Force Remove \(--force\)/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /Force Remove \(--force\)/i }));
    expect(onRemoveWorktree).toHaveBeenNthCalledWith(2, '/repos/GitAnvil-wt-release', true);

    await user.click(screen.getByRole('button', { name: /Add Worktree/i }));
    await user.click(screen.getByRole('button', { name: /Browse\.\.\./i }));
    await user.type(screen.getByLabelText('New branch name'), 'feat/new-wt');
    await user.click(screen.getByRole('button', { name: 'Create Worktree' }));

    expect(onAddWorktree).toHaveBeenCalledWith({
      path: '/repos/wt-browsed',
      newBranch: 'feat/new-wt',
      branch: 'main',
    });
  });
});
