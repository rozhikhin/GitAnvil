// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RepoTabBar } from '@renderer/features/workbench/RepoTabBar';
import type { RecentRepositoryDto, WorkspaceTabDto } from '@shared/ipc/schemas';

const tabs: WorkspaceTabDto[] = [
  { path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true, currentBranch: 'main' },
  { path: '/repos/alpha', name: 'alpha', isDemo: false, currentBranch: 'feat/ui' },
];

const recents: RecentRepositoryDto[] = [
  {
    name: 'GitAnvil Demo',
    path: 'demo://gitanvil',
    isDemo: true,
    lastOpenedAt: '2026-12-09T12:00:00Z',
  },
  { name: 'alpha', path: '/repos/alpha', isDemo: false, lastOpenedAt: '2026-12-09T12:01:00Z' },
  { name: 'beta', path: '/repos/beta', isDemo: false, lastOpenedAt: '2026-12-09T12:02:00Z' },
];

describe('RepoTabBar', () => {
  it('renders open tabs with active selection, branch badge, and path tooltips', () => {
    render(
      <RepoTabBar
        tabs={tabs}
        activeRepoPath="/repos/alpha"
        recentRepositories={recents}
        onSelectTab={vi.fn()}
        onCloseTab={vi.fn()}
        onOpenLocalRepo={vi.fn()}
        onOpenDemo={vi.fn()}
        onOpenRecent={vi.fn()}
      />,
    );

    const demoTab = screen.getByRole('tab', { name: /GitAnvil Demo/i });
    const alphaTab = screen.getByRole('tab', { name: /alpha/i });
    expect(demoTab).toHaveAttribute('aria-selected', 'false');
    expect(alphaTab).toHaveAttribute('aria-selected', 'true');
    expect(alphaTab).toHaveAttribute('title', '/repos/alpha');
    expect(screen.getByText('feat/ui')).toBeInTheDocument();
  });

  it('activates tab on click and closes tab via close button or middle-click without propagating selection', async () => {
    const user = userEvent.setup();
    const onSelectTab = vi.fn();
    const onCloseTab = vi.fn();

    render(
      <RepoTabBar
        tabs={tabs}
        activeRepoPath="/repos/alpha"
        recentRepositories={recents}
        onSelectTab={onSelectTab}
        onCloseTab={onCloseTab}
        onOpenLocalRepo={vi.fn()}
        onOpenDemo={vi.fn()}
        onOpenRecent={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('tab', { name: /GitAnvil Demo/i }));
    expect(onSelectTab).toHaveBeenCalledWith('demo://gitanvil');

    await user.click(screen.getByRole('button', { name: 'Close tab alpha' }));
    expect(onCloseTab).toHaveBeenCalledWith('/repos/alpha');
    expect(onSelectTab).not.toHaveBeenCalledWith('/repos/alpha');

    fireEvent.mouseUp(screen.getByRole('tab', { name: /GitAnvil Demo/i }), { button: 1 });
    // Also support auxclick for middle mouse button
    fireEvent(
      screen.getByRole('tab', { name: /GitAnvil Demo/i }),
      new MouseEvent('auxclick', { bubbles: true, button: 1 }),
    );
    expect(onCloseTab).toHaveBeenCalledWith('demo://gitanvil');
  });

  it('disables closing when only the Demo tab remains open', () => {
    render(
      <RepoTabBar
        tabs={[tabs[0]!]}
        activeRepoPath="demo://gitanvil"
        recentRepositories={recents}
        onSelectTab={vi.fn()}
        onCloseTab={vi.fn()}
        onOpenLocalRepo={vi.fn()}
        onOpenDemo={vi.fn()}
        onOpenRecent={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole('button', { name: 'Close tab GitAnvil Demo' }),
    ).not.toBeInTheDocument();
  });

  it('opens the + quick-open menu with local folder, Demo (when closed), and unopened recent repos', async () => {
    const user = userEvent.setup();
    const onOpenLocalRepo = vi.fn();
    const onOpenDemo = vi.fn();
    const onOpenRecent = vi.fn();

    render(
      <RepoTabBar
        tabs={[tabs[1]!]}
        activeRepoPath="/repos/alpha"
        recentRepositories={recents}
        onSelectTab={vi.fn()}
        onCloseTab={vi.fn()}
        onOpenLocalRepo={onOpenLocalRepo}
        onOpenDemo={onOpenDemo}
        onOpenRecent={onOpenRecent}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Open repository in new tab' }));
    expect(screen.getByRole('menuitem', { name: /Open Local Folder/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Open Demo Workspace/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /beta/i })).toBeInTheDocument();
    // Already open alpha should not be listed as an unopened recent item
    expect(screen.queryByRole('menuitem', { name: /^alpha/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('menuitem', { name: /beta/i }));
    expect(onOpenRecent).toHaveBeenCalledWith('/repos/beta');

    await user.click(screen.getByRole('button', { name: 'Open repository in new tab' }));
    await user.click(screen.getByRole('menuitem', { name: /Open Demo Workspace/i }));
    expect(onOpenDemo).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Open repository in new tab' }));
    await user.click(screen.getByRole('menuitem', { name: /Open Local Folder/i }));
    expect(onOpenLocalRepo).toHaveBeenCalledTimes(1);
  });
});
