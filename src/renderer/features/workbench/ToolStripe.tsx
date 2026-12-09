import { FolderGit2, GitBranch, GitCommitHorizontal, History, Layers } from 'lucide-react';
import type { ActiveToolTab } from '../../state/useWorkspaceStore';

interface ToolStripeProps {
  activeTool: ActiveToolTab;
  showBranchesPane: boolean;
  changesCount: number;
  shelfCount: number;
  onSelectTool: (tool: ActiveToolTab) => void;
  onToggleBranches: () => void;
}

export function ToolStripe({
  activeTool,
  showBranchesPane,
  changesCount,
  shelfCount,
  onSelectTool,
  onToggleBranches,
}: ToolStripeProps) {
  const itemClass = (active: boolean) =>
    `relative flex h-10 w-10 items-center justify-center rounded-md transition-colors ${
      active ? 'bg-[var(--bg-selection)] text-[var(--text-strong)]' : 'hover:bg-[var(--bg-hover)]'
    }`;

  return (
    <aside
      aria-label="Tool Windows"
      className="flex w-12 shrink-0 flex-col items-center gap-1.5 border-r py-2"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-secondary)',
      }}
    >
      <button
        type="button"
        title="Git Log & Graph (Alt+9)"
        aria-label="Git Log"
        aria-pressed={activeTool === 'log'}
        onClick={() => onSelectTool('log')}
        className={itemClass(activeTool === 'log')}
      >
        <History size={17} />
      </button>

      <button
        type="button"
        title="Commit Tool Window (Alt+0)"
        aria-label="Commit"
        aria-pressed={activeTool === 'commit'}
        onClick={() => onSelectTool('commit')}
        className={itemClass(activeTool === 'commit')}
      >
        <GitCommitHorizontal size={17} />
        {changesCount > 0 && (
          <span
            className="absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 text-[9px] font-bold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            {changesCount}
          </span>
        )}
      </button>

      <button
        type="button"
        title="Shelf / Stash"
        aria-label="Shelf"
        aria-pressed={activeTool === 'shelf'}
        onClick={() => onSelectTool('shelf')}
        className={itemClass(activeTool === 'shelf')}
      >
        <Layers size={17} />
        {shelfCount > 0 && (
          <span
            className="absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 text-[9px] font-semibold"
            style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--text-strong)' }}
          >
            {shelfCount}
          </span>
        )}
      </button>

      <button
        type="button"
        title="Submodules & Worktrees"
        aria-label="Submodules & Worktrees"
        aria-pressed={activeTool === 'workspace'}
        onClick={() => onSelectTool('workspace')}
        className={itemClass(activeTool === 'workspace')}
      >
        <FolderGit2 size={17} />
      </button>

      <div className="my-1 h-px w-6" style={{ backgroundColor: 'var(--border-subtle)' }} />

      <button
        type="button"
        title="Toggle Branches Sidebar"
        aria-label="Branches"
        aria-pressed={showBranchesPane}
        onClick={onToggleBranches}
        className={itemClass(showBranchesPane)}
      >
        <GitBranch size={17} />
      </button>
    </aside>
  );
}
