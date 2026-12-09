import { useEffect, useRef, useState } from 'react';
import { FolderGit2, FolderOpen, Plus, Sparkles, X } from 'lucide-react';
import type { RecentRepositoryDto, WorkspaceTabDto } from '@shared/ipc/schemas';

export interface TabStatusIndicator {
  readonly changesCount: number;
  readonly hasActiveOperation: boolean;
}

interface RepoTabBarProps {
  tabs: WorkspaceTabDto[];
  activeRepoPath: string;
  recentRepositories: RecentRepositoryDto[];
  tabStatuses?: Record<string, TabStatusIndicator>;
  onSelectTab: (repoPath: string) => void;
  onCloseTab: (repoPath: string) => void;
  onOpenLocalRepo: () => void;
  onOpenDemo: () => void;
  onOpenRecent: (repoPath: string) => void;
}

export function RepoTabBar({
  tabs,
  activeRepoPath,
  recentRepositories,
  tabStatuses,
  onSelectTab,
  onCloseTab,
  onOpenLocalRepo,
  onOpenDemo,
  onOpenRecent,
}: RepoTabBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        e.target instanceof Node &&
        !menuContainerRef.current.contains(e.target)
      ) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [menuOpen]);

  const openPaths = new Set(tabs.map((t) => t.path));
  const hasDemoOpen = tabs.some((t) => t.path === 'demo://gitanvil');
  const unopenedRecents = recentRepositories.filter(
    (r) => !openPaths.has(r.path) && r.path !== 'demo://gitanvil',
  );

  return (
    <div
      className="relative flex h-8 shrink-0 items-center border-b px-2 select-none"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div
        role="tablist"
        aria-label="Open repositories"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const isActive = tab.path === activeRepoPath;
          const isSoleDemo = tabs.length === 1 && tab.path === 'demo://gitanvil';
          const status = tabStatuses?.[tab.path];

          return (
            <div
              key={tab.path}
              role="tab"
              tabIndex={0}
              aria-selected={isActive}
              title={tab.path}
              onClick={() => onSelectTab(tab.path)}
              onMouseDown={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                }
              }}
              onAuxClick={(e) => {
                if (e.button === 1 && !isSoleDemo) {
                  e.preventDefault();
                  e.stopPropagation();
                  onCloseTab(tab.path);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTab(tab.path);
                }
              }}
              className="group relative flex h-6 max-w-60 shrink-0 cursor-pointer items-center gap-1.5 rounded border px-2 text-xs transition-colors hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: isActive ? 'var(--bg-canvas)' : 'var(--bg-elevated)',
                borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                color: isActive ? 'var(--text-strong)' : 'var(--text-secondary)',
              }}
            >
              {tab.isDemo ? (
                <Sparkles
                  size={12}
                  className="shrink-0"
                  style={{ color: isActive ? 'var(--accent)' : 'var(--text-secondary)' }}
                />
              ) : (
                <FolderGit2
                  size={12}
                  className="shrink-0"
                  style={{ color: isActive ? 'var(--accent)' : 'var(--text-secondary)' }}
                />
              )}

              <span className="truncate font-medium">{tab.name}</span>

              {tab.currentBranch && (
                <span
                  className="max-w-24 truncate rounded px-1 py-0 text-[10px]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {tab.currentBranch}
                </span>
              )}

              {status?.hasActiveOperation ? (
                <span
                  aria-label="Operation in progress"
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: 'var(--status-conflicted)' }}
                />
              ) : status && status.changesCount > 0 ? (
                <span
                  aria-label={`${status.changesCount} uncommitted changes`}
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: 'var(--status-modified)' }}
                />
              ) : null}

              {!isSoleDemo && (
                <button
                  type="button"
                  aria-label={`Close tab ${tab.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.path);
                  }}
                  className="ml-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded opacity-70 transition-opacity hover:bg-[var(--bg-hover)] hover:opacity-100 group-hover:opacity-100"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <X size={11} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div ref={menuContainerRef} className="relative ml-1.5 shrink-0">
        <button
          type="button"
          aria-label="Open repository in new tab"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title="Open repository in new tab"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="flex h-6 w-6 items-center justify-center rounded border transition-colors hover:bg-[var(--bg-hover)]"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <Plus size={13} />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="New repository tab options"
            className="absolute top-7 right-0 z-40 min-w-56 rounded-md border p-1 shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenLocalRepo();
              }}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs hover:bg-[var(--bg-hover)]"
            >
              <FolderOpen size={13} style={{ color: 'var(--accent)' }} />
              <span>Open Local Folder...</span>
            </button>

            {!hasDemoOpen && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenDemo();
                }}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs hover:bg-[var(--bg-hover)]"
              >
                <Sparkles size={13} style={{ color: 'var(--accent)' }} />
                <span>Open Demo Workspace</span>
              </button>
            )}

            {unopenedRecents.length > 0 && (
              <>
                <div
                  className="my-1 border-t px-2.5 pt-1 text-[10px] font-semibold tracking-wider uppercase"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  Recent Repositories
                </div>
                {unopenedRecents.map((repo) => (
                  <button
                    key={repo.path}
                    type="button"
                    role="menuitem"
                    title={repo.path}
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenRecent(repo.path);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs hover:bg-[var(--bg-hover)]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FolderGit2
                        size={12}
                        className="shrink-0"
                        style={{ color: 'var(--text-secondary)' }}
                      />
                      <span className="truncate">{repo.name}</span>
                    </span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
