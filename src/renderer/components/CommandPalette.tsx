import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CloudDownload,
  FolderGit2,
  FolderOpen,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  GitPullRequest,
  GitPullRequestCreate,
  History,
  Layers,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sun,
  XCircle,
} from 'lucide-react';
import type {
  ActiveGitOperationDto,
  BranchDto,
  ThemeMode,
  WorkspaceTabDto,
} from '@shared/ipc/schemas';
import type { ActiveToolTab } from '../state/useWorkspaceStore';

interface PaletteAction {
  readonly id: string;
  readonly label: string;
  readonly shortcut?: string;
  readonly icon: React.ReactNode;
  readonly run: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  theme: ThemeMode;
  branches?: BranchDto[];
  currentBranch?: string | null;
  selectedCommitHash?: string | null;
  inspectedFilePath?: string | null;
  activeOperation?: ActiveGitOperationDto | null;
  conflictedCount?: number;
  openTabs?: WorkspaceTabDto[];
  activeRepoPath?: string;
  onClose: () => void;
  onSelectTab?: (repoPath: string) => void;
  onNextTab?: () => void;
  onPrevTab?: () => void;
  onCloseActiveTab?: () => void;
  onSwitchTool: (tool: ActiveToolTab) => void;
  onToggleBranches: () => void;
  onToggleTheme: () => void;
  onOpenSettings?: () => void;
  onOpenLocalRepo: () => void;
  onSwitchToDemo: () => void;
  onRefresh: () => void;
  onOpenNewBranch?: () => void;
  onCheckoutBranch?: (branch: BranchDto) => void;
  onMergeBranch?: (branch: BranchDto) => void;
  onRebaseBranch?: (branch: BranchDto) => void;
  onCherryPickCommit?: (commitHash: string) => void;
  onOpenInteractiveRebase?: () => void;
  onOpenFileHistory?: (filePath: string) => void;
  onOpenFileBlame?: (filePath: string) => void;
  onOpenConflictResolver?: () => void;
  onContinueOperation?: (operation: ActiveGitOperationDto) => void;
  onSkipOperation?: (operation: ActiveGitOperationDto) => void;
  onAbortOperation?: (operation: ActiveGitOperationDto) => void;
  onInitAllSubmodules?: () => void;
  onUpdateSubmodulesRecursive?: () => void;
  onFetch?: () => void;
  onPull?: () => void;
  onPullRebase?: () => void;
  onPush?: () => void;
}

export function CommandPalette({
  isOpen,
  theme,
  branches = [],
  currentBranch,
  selectedCommitHash,
  inspectedFilePath,
  activeOperation,
  conflictedCount = 0,
  openTabs = [],
  activeRepoPath,
  onClose,
  onSelectTab,
  onNextTab,
  onPrevTab,
  onCloseActiveTab,
  onSwitchTool,
  onToggleBranches,
  onToggleTheme,
  onOpenSettings,
  onOpenLocalRepo,
  onSwitchToDemo,
  onRefresh,
  onOpenNewBranch,
  onCheckoutBranch,
  onMergeBranch,
  onRebaseBranch,
  onCherryPickCommit,
  onOpenInteractiveRebase,
  onOpenFileHistory,
  onOpenFileBlame,
  onOpenConflictResolver,
  onContinueOperation,
  onSkipOperation,
  onAbortOperation,
  onInitAllSubmodules,
  onUpdateSubmodulesRecursive,
  onFetch,
  onPull,
  onPullRebase,
  onPush,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setQuery('');
      setActiveIndex(0);
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [isOpen]);

  const actions: PaletteAction[] = useMemo(
    () => [
      {
        id: 'tool-log',
        label: 'View: Git Log & Graph',
        shortcut: 'Alt+9',
        icon: <History size={14} />,
        run: () => onSwitchTool('log'),
      },
      {
        id: 'tool-commit',
        label: 'View: Commit Tool Window',
        shortcut: 'Alt+0',
        icon: <GitCommitHorizontal size={14} />,
        run: () => onSwitchTool('commit'),
      },
      {
        id: 'tool-shelf',
        label: 'View: Shelf / Stash',
        icon: <Layers size={14} />,
        run: () => onSwitchTool('shelf'),
      },
      {
        id: 'tool-workspace',
        label: 'View: Submodules & Worktrees',
        icon: <FolderGit2 size={14} />,
        run: () => onSwitchTool('workspace'),
      },
      {
        id: 'toggle-branches',
        label: 'Toggle Branches Sidebar',
        icon: <GitBranch size={14} />,
        run: onToggleBranches,
      },
      {
        id: 'open-repo',
        label: 'Repository: Open Local Folder...',
        icon: <FolderOpen size={14} />,
        run: onOpenLocalRepo,
      },
      {
        id: 'switch-demo',
        label: 'Repository: Switch to Demo Workspace',
        icon: <GitBranch size={14} />,
        run: onSwitchToDemo,
      },
      ...(onNextTab && openTabs.length > 1
        ? [
            {
              id: 'tab-next',
              label: 'Tabs: Next Repository Tab',
              shortcut: 'Ctrl+Tab',
              icon: <FolderGit2 size={14} />,
              run: onNextTab,
            },
          ]
        : []),
      ...(onPrevTab && openTabs.length > 1
        ? [
            {
              id: 'tab-prev',
              label: 'Tabs: Previous Repository Tab',
              shortcut: 'Ctrl+Shift+Tab',
              icon: <FolderGit2 size={14} />,
              run: onPrevTab,
            },
          ]
        : []),
      ...(onCloseActiveTab && (openTabs.length > 1 || activeRepoPath !== 'demo://gitanvil')
        ? [
            {
              id: 'tab-close',
              label: 'Tabs: Close Active Repository Tab',
              shortcut: 'Ctrl+W',
              icon: <XCircle size={14} />,
              run: onCloseActiveTab,
            },
          ]
        : []),
      ...(onSelectTab
        ? openTabs
            .filter((t) => t.path !== activeRepoPath)
            .map((t) => ({
              id: `tab-switch-${t.path}`,
              label: `Tab: Switch to ${t.name}`,
              icon: <FolderGit2 size={14} />,
              run: () => onSelectTab(t.path),
            }))
        : []),
      {
        id: 'refresh',
        label: 'Git: Refresh Repository Snapshot',
        icon: <RefreshCw size={14} />,
        run: onRefresh,
      },
      ...(onFetch
        ? [
            {
              id: 'git-fetch',
              label: 'Git: Fetch All Remotes (--prune)',
              icon: <CloudDownload size={14} />,
              run: onFetch,
            },
          ]
        : []),
      ...(onPull
        ? [
            {
              id: 'git-pull',
              label: 'Git: Pull Remote Changes',
              icon: <ArrowDownToLine size={14} />,
              run: onPull,
            },
          ]
        : []),
      ...(onPullRebase
        ? [
            {
              id: 'git-pull-rebase',
              label: 'Git: Pull with Rebase',
              icon: <GitPullRequest size={14} />,
              run: onPullRebase,
            },
          ]
        : []),
      ...(onPush
        ? [
            {
              id: 'git-push',
              label: 'Git: Push to Remote',
              icon: <ArrowUpFromLine size={14} />,
              run: onPush,
            },
          ]
        : []),
      {
        id: 'theme',
        label: `Appearance: Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        icon: theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />,
        run: onToggleTheme,
      },
      ...(onOpenSettings
        ? [
            {
              id: 'open-settings',
              label: 'Preferences: Open Settings',
              shortcut: 'Ctrl+,',
              icon: <Settings size={14} />,
              run: onOpenSettings,
            },
          ]
        : []),
      ...(onOpenNewBranch
        ? [
            {
              id: 'git-new-branch',
              label: 'Git: New Branch...',
              icon: <Plus size={14} />,
              run: onOpenNewBranch,
            },
          ]
        : []),
      ...(selectedCommitHash && onCherryPickCommit
        ? [
            {
              id: 'git-cherry-pick',
              label: `Git: Cherry-Pick ${selectedCommitHash.slice(0, 7)}`,
              icon: <GitPullRequestCreate size={14} />,
              run: () => onCherryPickCommit(selectedCommitHash),
            },
          ]
        : []),
      ...(onOpenInteractiveRebase
        ? [
            {
              id: 'git-interactive-rebase',
              label: 'Git: Interactive Rebase...',
              icon: <GitPullRequest size={14} />,
              run: onOpenInteractiveRebase,
            },
          ]
        : []),
      ...(inspectedFilePath && onOpenFileHistory
        ? [
            {
              id: 'git-file-history',
              label: `Git: File History (${inspectedFilePath})`,
              icon: <History size={14} />,
              run: () => onOpenFileHistory(inspectedFilePath),
            },
          ]
        : []),
      ...(inspectedFilePath && onOpenFileBlame
        ? [
            {
              id: 'git-file-blame',
              label: `Git: Annotate / Blame (${inspectedFilePath})`,
              icon: <History size={14} />,
              run: () => onOpenFileBlame(inspectedFilePath),
            },
          ]
        : []),
      ...(conflictedCount > 0 && onOpenConflictResolver
        ? [
            {
              id: 'git-resolve-conflicts',
              label: `Git: Resolve Merge Conflicts (${conflictedCount})...`,
              icon: <GitMerge size={14} />,
              run: onOpenConflictResolver,
            },
          ]
        : []),
      ...(activeOperation && onContinueOperation
        ? [
            {
              id: 'git-continue-op',
              label: `Git: Continue ${activeOperation}`,
              icon: <GitPullRequest size={14} />,
              run: () => onContinueOperation(activeOperation),
            },
          ]
        : []),
      ...(activeOperation &&
      (activeOperation === 'rebase' || activeOperation === 'cherry-pick') &&
      onSkipOperation
        ? [
            {
              id: 'git-skip-op',
              label: `Git: Skip ${activeOperation}`,
              icon: <GitPullRequest size={14} />,
              run: () => onSkipOperation(activeOperation),
            },
          ]
        : []),
      ...(activeOperation && onAbortOperation
        ? [
            {
              id: 'git-abort-op',
              label: `Git: Abort ${activeOperation}`,
              icon: <XCircle size={14} />,
              run: () => onAbortOperation(activeOperation),
            },
          ]
        : []),
      ...(onInitAllSubmodules
        ? [
            {
              id: 'git-submodules-init-all',
              label: 'Git: Init All Submodules',
              icon: <FolderGit2 size={14} />,
              run: onInitAllSubmodules,
            },
          ]
        : []),
      ...(onUpdateSubmodulesRecursive
        ? [
            {
              id: 'git-submodules-update-recursive',
              label: 'Git: Update Submodules (--init --recursive)',
              icon: <FolderGit2 size={14} />,
              run: onUpdateSubmodulesRecursive,
            },
          ]
        : []),
      ...branches
        .filter((b) => !b.isHead)
        .flatMap((b) => {
          const items: PaletteAction[] = [];
          if (onCheckoutBranch) {
            items.push({
              id: `checkout-${b.fullName}`,
              label: `Git: Checkout ${b.name}`,
              icon: <GitBranch size={14} />,
              run: () => onCheckoutBranch(b),
            });
          }
          if (onMergeBranch) {
            items.push({
              id: `merge-${b.fullName}`,
              label: `Git: Merge ${b.name} into ${currentBranch ?? 'HEAD'}`,
              icon: <GitMerge size={14} />,
              run: () => onMergeBranch(b),
            });
          }
          if (b.kind === 'local' && onRebaseBranch) {
            items.push({
              id: `rebase-${b.fullName}`,
              label: `Git: Rebase ${currentBranch ?? 'HEAD'} onto ${b.name}`,
              icon: <GitPullRequest size={14} />,
              run: () => onRebaseBranch(b),
            });
          }
          return items;
        }),
    ],
    [
      activeOperation,
      activeRepoPath,
      branches,
      conflictedCount,
      currentBranch,
      inspectedFilePath,
      onAbortOperation,
      onCheckoutBranch,
      onCherryPickCommit,
      onCloseActiveTab,
      onContinueOperation,
      onFetch,
      onInitAllSubmodules,
      onMergeBranch,
      onNextTab,
      onOpenConflictResolver,
      onOpenFileBlame,
      onOpenFileHistory,
      onOpenInteractiveRebase,
      onOpenLocalRepo,
      onOpenNewBranch,
      onOpenSettings,
      onPrevTab,
      onPull,
      onPullRebase,
      onPush,
      onRebaseBranch,
      onRefresh,
      onSelectTab,
      onSkipOperation,
      onSwitchToDemo,
      onSwitchTool,
      onToggleBranches,
      onToggleTheme,
      onUpdateSubmodulesRecursive,
      openTabs,
      selectedCommitHash,
      theme,
    ],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(q));
  }, [actions, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const clampIndex = filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' && filtered.length > 0) {
      e.preventDefault();
      setActiveIndex((idx) => (idx + 1) % filtered.length);
    } else if (e.key === 'ArrowUp' && filtered.length > 0) {
      e.preventDefault();
      setActiveIndex((idx) => (idx - 1 + filtered.length) % filtered.length);
    } else if (e.key === 'Enter' && filtered.length > 0) {
      const action = filtered[clampIndex];
      if (action) {
        e.preventDefault();
        action.run();
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'Tab' && dialogRef.current) {
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'input, button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-20"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        onKeyDown={handleKeyDown}
        className="w-full max-w-lg overflow-hidden rounded-lg border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-2 border-b px-3 py-2.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search size={15} style={{ color: 'var(--text-secondary)' }} />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search actions, tool windows, or repositories..."
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--text-strong)' }}
          />
          <kbd
            className="rounded border px-1.5 py-0.5 text-[10px]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              No matching actions
            </div>
          ) : (
            filtered.map((action, index) => {
              const isHighlighted = index === clampIndex;
              return (
                <button
                  key={action.id}
                  type="button"
                  data-active={isHighlighted}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => {
                    action.run();
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded px-2.5 py-2 text-left text-xs transition-colors hover:bg-[var(--bg-hover)]"
                  style={{
                    backgroundColor: isHighlighted ? 'var(--bg-selection)' : 'transparent',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span className="flex items-center gap-2.5">
                    <span style={{ color: 'var(--text-secondary)' }}>{action.icon}</span>
                    <span>{action.label}</span>
                  </span>
                  {action.shortcut && (
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {action.shortcut}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
