// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CommandPalette } from '@renderer/components/CommandPalette';

describe('CommandPalette', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <CommandPalette
        isOpen={false}
        theme="dark"
        onClose={vi.fn()}
        onSwitchTool={vi.fn()}
        onToggleBranches={vi.fn()}
        onToggleTheme={vi.fn()}
        onOpenLocalRepo={vi.fn()}
        onSwitchToDemo={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('filters actions and executes chosen command then closes', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onToggleTheme = vi.fn();

    render(
      <CommandPalette
        isOpen={true}
        theme="dark"
        onClose={onClose}
        onSwitchTool={vi.fn()}
        onToggleBranches={vi.fn()}
        onToggleTheme={onToggleTheme}
        onOpenLocalRepo={vi.fn()}
        onSwitchToDemo={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    const input = screen.getByPlaceholderText(/Search actions/i);
    await user.type(input, 'Light');
    await user.click(screen.getByRole('button', { name: /Switch to Light Theme/i }));

    expect(onToggleTheme).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('navigates actions with ArrowDown and executes highlighted action on Enter', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSwitchTool = vi.fn();

    render(
      <CommandPalette
        isOpen={true}
        theme="dark"
        onClose={onClose}
        onSwitchTool={onSwitchTool}
        onToggleBranches={vi.fn()}
        onToggleTheme={vi.fn()}
        onOpenLocalRepo={vi.fn()}
        onSwitchToDemo={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    await user.keyboard('{ArrowDown}{Enter}');
    expect(onSwitchTool).toHaveBeenCalledWith('commit');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('exposes Git branch, cherry-pick, and abort commands when provided', async () => {
    const user = userEvent.setup();
    const onOpenNewBranch = vi.fn();
    const onAbortOperation = vi.fn();

    render(
      <CommandPalette
        isOpen={true}
        theme="dark"
        onClose={vi.fn()}
        onSwitchTool={vi.fn()}
        onToggleBranches={vi.fn()}
        onToggleTheme={vi.fn()}
        onOpenLocalRepo={vi.fn()}
        onSwitchToDemo={vi.fn()}
        onRefresh={vi.fn()}
        activeOperation="merge"
        onOpenNewBranch={onOpenNewBranch}
        onAbortOperation={onAbortOperation}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Git: New Branch/i }));
    expect(onOpenNewBranch).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Git: Abort merge/i }));
    expect(onAbortOperation).toHaveBeenCalledWith('merge');
  });

  it('exposes Git Fetch, Pull, and Push commands when provided', async () => {
    const user = userEvent.setup();
    const onFetch = vi.fn();
    const onPull = vi.fn();
    const onPush = vi.fn();

    render(
      <CommandPalette
        isOpen={true}
        theme="dark"
        onClose={vi.fn()}
        onSwitchTool={vi.fn()}
        onToggleBranches={vi.fn()}
        onToggleTheme={vi.fn()}
        onOpenLocalRepo={vi.fn()}
        onSwitchToDemo={vi.fn()}
        onRefresh={vi.fn()}
        onFetch={onFetch}
        onPull={onPull}
        onPush={onPush}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Git: Fetch/i }));
    expect(onFetch).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Git: Pull/i }));
    expect(onPull).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Git: Push/i }));
    expect(onPush).toHaveBeenCalledTimes(1);
  });

  it('exposes Resolve Merge Conflicts and Continue operation commands when active', async () => {
    const user = userEvent.setup();
    const onOpenInteractiveRebase = vi.fn();
    const onOpenFileHistory = vi.fn();
    const onOpenFileBlame = vi.fn();
    const onOpenConflictResolver = vi.fn();
    const onContinueOperation = vi.fn();
    const onSkipOperation = vi.fn();
    const onSwitchTool = vi.fn();
    const onInitAllSubmodules = vi.fn();
    const onUpdateSubmodulesRecursive = vi.fn();

    render(
      <CommandPalette
        isOpen={true}
        theme="dark"
        inspectedFilePath="src/App.tsx"
        activeOperation="rebase"
        conflictedCount={2}
        onClose={vi.fn()}
        onSwitchTool={onSwitchTool}
        onToggleBranches={vi.fn()}
        onToggleTheme={vi.fn()}
        onOpenLocalRepo={vi.fn()}
        onSwitchToDemo={vi.fn()}
        onRefresh={vi.fn()}
        onOpenInteractiveRebase={onOpenInteractiveRebase}
        onOpenFileHistory={onOpenFileHistory}
        onOpenFileBlame={onOpenFileBlame}
        onOpenConflictResolver={onOpenConflictResolver}
        onContinueOperation={onContinueOperation}
        onSkipOperation={onSkipOperation}
        onInitAllSubmodules={onInitAllSubmodules}
        onUpdateSubmodulesRecursive={onUpdateSubmodulesRecursive}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Git: Interactive Rebase/i }));
    expect(onOpenInteractiveRebase).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Git: File History \(src\/App\.tsx\)/i }));
    expect(onOpenFileHistory).toHaveBeenCalledWith('src/App.tsx');

    await user.click(
      screen.getByRole('button', { name: /Git: Annotate \/ Blame \(src\/App\.tsx\)/i }),
    );
    expect(onOpenFileBlame).toHaveBeenCalledWith('src/App.tsx');

    await user.click(screen.getByRole('button', { name: /Git: Resolve Merge Conflicts \(2\)/i }));
    expect(onOpenConflictResolver).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Git: Continue rebase/i }));
    expect(onContinueOperation).toHaveBeenCalledWith('rebase');

    await user.click(screen.getByRole('button', { name: /Git: Skip rebase/i }));
    expect(onSkipOperation).toHaveBeenCalledWith('rebase');

    await user.click(screen.getByRole('button', { name: /View: Submodules & Worktrees/i }));
    expect(onSwitchTool).toHaveBeenCalledWith('workspace');

    await user.click(screen.getByRole('button', { name: /Git: Init All Submodules/i }));
    expect(onInitAllSubmodules).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Git: Update Submodules/i }));
    expect(onUpdateSubmodulesRecursive).toHaveBeenCalledTimes(1);
  });

  it('exposes multi-tab repository switching, cycling, and closing commands', async () => {
    const user = userEvent.setup();
    const onSelectTab = vi.fn();
    const onNextTab = vi.fn();
    const onPrevTab = vi.fn();
    const onCloseActiveTab = vi.fn();

    render(
      <CommandPalette
        isOpen={true}
        theme="dark"
        openTabs={[
          { path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true },
          { path: '/repos/alpha', name: 'alpha', isDemo: false },
        ]}
        activeRepoPath="demo://gitanvil"
        onClose={vi.fn()}
        onSwitchTool={vi.fn()}
        onToggleBranches={vi.fn()}
        onToggleTheme={vi.fn()}
        onOpenLocalRepo={vi.fn()}
        onSwitchToDemo={vi.fn()}
        onRefresh={vi.fn()}
        onSelectTab={onSelectTab}
        onNextTab={onNextTab}
        onPrevTab={onPrevTab}
        onCloseActiveTab={onCloseActiveTab}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Tab: Switch to alpha/i }));
    expect(onSelectTab).toHaveBeenCalledWith('/repos/alpha');

    await user.click(screen.getByRole('button', { name: /Tabs: Next Repository Tab/i }));
    expect(onNextTab).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Tabs: Previous Repository Tab/i }));
    expect(onPrevTab).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Tabs: Close Active Repository Tab/i }));
    expect(onCloseActiveTab).toHaveBeenCalledTimes(1);
  });

  it('exposes Preferences: Open Settings command', async () => {
    const user = userEvent.setup();
    const onOpenSettings = vi.fn();

    render(
      <CommandPalette
        isOpen={true}
        theme="dark"
        onClose={vi.fn()}
        onSwitchTool={vi.fn()}
        onToggleBranches={vi.fn()}
        onToggleTheme={vi.fn()}
        onOpenLocalRepo={vi.fn()}
        onSwitchToDemo={vi.fn()}
        onRefresh={vi.fn()}
        onOpenSettings={onOpenSettings}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Preferences: Open Settings/i }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });
});
