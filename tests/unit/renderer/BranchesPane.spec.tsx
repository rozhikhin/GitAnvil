// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BranchesPane } from '@renderer/features/branches/BranchesPane';
import type { BranchDto, RepositoryInfoDto, TagDto } from '@shared/ipc/schemas';

const repository: RepositoryInfoDto = {
  id: 'repo-1',
  name: 'GitAnvil Demo',
  path: 'demo://gitanvil',
  isDemo: true,
  currentBranch: 'feature/dag-renderer',
  headCommitHash: 'f9a1c2d3e4b5',
  isDetachedHead: false,
  ahead: 2,
  behind: 1,
};

const branches: BranchDto[] = [
  {
    name: 'feature/dag-renderer',
    fullName: 'refs/heads/feature/dag-renderer',
    kind: 'local',
    isHead: true,
    upstream: 'origin/feature/dag-renderer',
    ahead: 2,
    behind: 1,
    lastCommitHash: 'f9a1c2d',
    isFavorite: true,
  },
  {
    name: 'main',
    fullName: 'refs/heads/main',
    kind: 'local',
    isHead: false,
    upstream: 'origin/main',
    ahead: 0,
    behind: 0,
    lastCommitHash: 'e8b2d3c',
    isFavorite: true,
  },
  {
    name: 'origin/main',
    fullName: 'refs/remotes/origin/main',
    kind: 'remote',
    isHead: false,
    upstream: null,
    ahead: 0,
    behind: 0,
    lastCommitHash: 'e8b2d3c',
    isFavorite: false,
  },
];

const tags: TagDto[] = [{ name: 'v0.2.0-rc1', targetHash: 'e8b2d3c' }];

describe('BranchesPane', () => {
  it('renders dedicated HEAD entry, categorized sections with aria-expanded, filters by text, and clicks branch or tag', async () => {
    const user = userEvent.setup();
    const onSelectBranch = vi.fn();
    const onSelectTag = vi.fn();

    render(
      <BranchesPane
        repository={repository}
        branches={branches}
        tags={tags}
        activeFilterBranch="main"
        onSelectBranch={onSelectBranch}
        onSelectTag={onSelectTag}
      />,
    );

    expect(screen.getByText('HEAD')).toBeInTheDocument();
    expect(screen.getByText('HEAD -> feature/dag-renderer')).toBeInTheDocument();
    expect(screen.getByText('origin/main')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Local \(2\)/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    await user.click(screen.getByRole('button', { name: /v0\.2\.0-rc1/i }));
    expect(onSelectTag).toHaveBeenCalledWith(tags[0]);

    // Filter branches by typing 'dag'
    await user.type(screen.getByLabelText('Filter branches'), 'dag');
    expect(screen.getByText('feature/dag-renderer')).toBeInTheDocument();
    expect(screen.queryByText('origin/main')).not.toBeInTheDocument();

    // Clicking HEAD filters by HEAD / active branch
    await user.click(screen.getByRole('button', { name: /HEAD -> feature\/dag-renderer/i }));
    expect(onSelectBranch).toHaveBeenCalledWith('HEAD');

    // Clear active filter via All button
    await user.click(screen.getByRole('button', { name: /All/i }));
    expect(onSelectBranch).toHaveBeenCalledWith(undefined);
  });
});
