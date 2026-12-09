import {
  ArrowDown,
  ArrowUp,
  Command,
  FolderOpen,
  GitBranch,
  Hammer,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { RecentRepositoryDto, RepositoryInfoDto, ThemeMode } from '@shared/ipc/schemas';

interface TopToolbarProps {
  repository: RepositoryInfoDto | null;
  recentRepositories: RecentRepositoryDto[];
  theme: ThemeMode;
  loading: boolean;
  onSelectRepository: (repoPath: string) => void;
  onBrowseLocalRepository: () => void;
  onSwitchToDemo: () => void;
  onRefresh: () => void;
  onToggleTheme: () => void;
  onOpenCommandPalette: () => void;
}

export function TopToolbar({
  repository,
  recentRepositories,
  theme,
  loading,
  onSelectRepository,
  onBrowseLocalRepository,
  onSwitchToDemo,
  onRefresh,
  onToggleTheme,
  onOpenCommandPalette,
}: TopToolbarProps) {
  const hasSelectedRepoInRecents = Boolean(
    repository && recentRepositories.some((r) => r.path === repository.path),
  );

  return (
    <header
      className="flex h-11 shrink-0 items-center justify-between gap-2 border-b px-3 select-none"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
        <div className="flex shrink-0 items-center gap-1.5 pr-1">
          <div
            className="flex h-6 w-6 items-center justify-center rounded-md"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Hammer size={14} />
          </div>
          <span
            className="text-sm font-semibold tracking-tight"
            style={{ color: 'var(--text-strong)' }}
          >
            GitAnvil
          </span>
        </div>

        <select
          aria-label="Active repository"
          value={repository?.path ?? 'demo://gitanvil'}
          onChange={(e) => onSelectRepository(e.target.value)}
          className="h-7 max-w-52 min-w-28 shrink rounded border px-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-strong)',
          }}
        >
          {!hasSelectedRepoInRecents && repository && (
            <option value={repository.path}>{repository.name}</option>
          )}
          {recentRepositories.map((repo) => (
            <option key={repo.path} value={repo.path}>
              {repo.isDemo ? `${repo.name} (Seeded)` : repo.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={onBrowseLocalRepository}
          className="flex h-7 shrink-0 items-center gap-1.5 rounded border px-2.5 text-xs transition-colors hover:bg-[var(--bg-hover)]"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <FolderOpen size={13} />
          <span>Open Repo...</span>
        </button>

        {!repository?.isDemo && (
          <button
            type="button"
            onClick={onSwitchToDemo}
            className="flex h-7 shrink-0 items-center gap-1 rounded border px-2 text-xs transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Sparkles size={12} />
            <span>Demo</span>
          </button>
        )}

        {repository && (
          <div
            className="flex h-7 max-w-52 min-w-0 items-center gap-1.5 rounded border px-2.5 text-xs"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-strong)',
            }}
            title={
              repository.isDetachedHead
                ? `DETACHED (${repository.headCommitHash?.slice(0, 7) ?? 'HEAD'})`
                : (repository.currentBranch ?? 'HEAD')
            }
          >
            <GitBranch size={13} className="shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="truncate font-medium">
              {repository.isDetachedHead
                ? `DETACHED (${repository.headCommitHash?.slice(0, 7) ?? 'HEAD'})`
                : (repository.currentBranch ?? 'HEAD')}
            </span>
            {repository.ahead > 0 && (
              <span
                className="inline-flex shrink-0 items-center text-[11px]"
                style={{ color: 'var(--status-added)' }}
              >
                <ArrowUp size={11} />
                {repository.ahead}
              </span>
            )}
            {repository.behind > 0 && (
              <span
                className="inline-flex shrink-0 items-center text-[11px]"
                style={{ color: 'var(--status-modified)' }}
              >
                <ArrowDown size={11} />
                {repository.behind}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onRefresh}
          title="Refresh workspace"
          aria-label="Refresh workspace"
          className="flex h-7 w-7 items-center justify-center rounded transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-primary)' }}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
          aria-label="Toggle theme"
          className="flex h-7 items-center gap-1 rounded px-2 text-xs transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-primary)' }}
        >
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          title="Search Everywhere / Command Palette (Ctrl+K)"
          aria-label="Command Palette"
          className="flex h-7 items-center gap-1.5 rounded border px-2 text-xs transition-colors hover:bg-[var(--bg-hover)]"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <Command size={12} />
          <span>Actions</span>
          <kbd className="text-[10px]">Ctrl+K</kbd>
        </button>
      </div>
    </header>
  );
}
