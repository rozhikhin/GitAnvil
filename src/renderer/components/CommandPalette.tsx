import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  GitBranch,
  GitCommitHorizontal,
  History,
  Layers,
  Moon,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react';
import type { ThemeMode } from '@shared/ipc/schemas';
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
  onClose: () => void;
  onSwitchTool: (tool: ActiveToolTab) => void;
  onToggleBranches: () => void;
  onToggleTheme: () => void;
  onOpenLocalRepo: () => void;
  onSwitchToDemo: () => void;
  onRefresh: () => void;
}

export function CommandPalette({
  isOpen,
  theme,
  onClose,
  onSwitchTool,
  onToggleBranches,
  onToggleTheme,
  onOpenLocalRepo,
  onSwitchToDemo,
  onRefresh,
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
      {
        id: 'refresh',
        label: 'Git: Refresh Repository Snapshot',
        icon: <RefreshCw size={14} />,
        run: onRefresh,
      },
      {
        id: 'theme',
        label: `Appearance: Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        icon: theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />,
        run: onToggleTheme,
      },
    ],
    [
      onOpenLocalRepo,
      onRefresh,
      onSwitchToDemo,
      onSwitchTool,
      onToggleBranches,
      onToggleTheme,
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
