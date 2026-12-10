import { observeElementRect, useVirtualizer } from '@tanstack/react-virtual';
import {
  GitBranch,
  GitPullRequest,
  GitPullRequestCreate,
  Plus,
  Search,
  User,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_UI_FONT_SIZE,
  type CommitDetailsDto,
  type CommitFilterDto,
  type CommitGraphRowDto,
  type CommitRefDto,
  type FileDiffDto,
} from '@shared/ipc/schemas';
import { SplitHandle } from '../../components/SplitHandle';
import {
  MIN_PANE_SIZE_PX,
  clampPanePercent,
  clampPaneSize,
} from '../../components/paneSizing';
import type { DiffViewMode } from '../../state/useWorkspaceStore';
import { DiffViewer } from '../diff/DiffViewer';
import { CommitDetailsPane } from './CommitDetailsPane';
import { CommitGraphSvg } from './CommitGraphSvg';

interface GitLogViewProps {
  rows: CommitGraphRowDto[];
  maxGraphLanes: number;
  filter: CommitFilterDto;
  selectedCommitHash: string | null;
  commitDetails: CommitDetailsDto | null;
  selectedDiffFile: string | null;
  activeDiff: FileDiffDto | null;
  diffViewMode: DiffViewMode;
  uiFontSize?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onFilterChange: (patch: Partial<CommitFilterDto>) => void;
  onSelectCommit: (hash: string) => void;
  onSelectCommitFile: (filePath: string, commitHash: string) => void;
  onDiffModeChange: (mode: DiffViewMode) => void;
  onCheckoutCommit?: (commitHash: string) => void;
  onCreateBranchFromCommit?: (commitHash: string) => void;
  onCherryPickCommit?: (commitHash: string) => void;
  onInteractiveRebaseFromCommit?: (commitHash: string) => void;
  onOpenFileHistory?: (filePath: string) => void;
  onOpenFileBlame?: (filePath: string, commitHash?: string) => void;
}

const ROW_HEIGHT = 28;

function refPillStyle(ref: CommitRefDto): { bg: string; text: string } {
  if (ref.kind === 'head') return { bg: 'var(--accent)', text: '#ffffff' };
  if (ref.kind === 'tag') return { bg: 'var(--diff-hunk-bg)', text: 'var(--diff-hunk-text)' };
  if (ref.kind === 'remote-branch') {
    return { bg: 'var(--bg-elevated)', text: 'var(--text-secondary)' };
  }
  return { bg: 'var(--diff-add-bg)', text: 'var(--diff-add-text)' };
}

export function GitLogView({
  rows,
  maxGraphLanes,
  filter,
  selectedCommitHash,
  commitDetails,
  selectedDiffFile,
  activeDiff,
  diffViewMode,
  uiFontSize = DEFAULT_UI_FONT_SIZE,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  onFilterChange,
  onSelectCommit,
  onSelectCommitFile,
  onDiffModeChange,
  onCheckoutCommit,
  onCreateBranchFromCommit,
  onCherryPickCommit,
  onInteractiveRebaseFromCommit,
  onOpenFileHistory,
  onOpenFileBlame,
}: GitLogViewProps) {
  const [queryInput, setQueryInput] = useState(filter.query ?? '');
  const [authorInput, setAuthorInput] = useState(filter.author ?? '');
  const [detailsWidth, setDetailsWidth] = useState(380);
  const [detailsHeightPct, setDetailsHeightPct] = useState(46);
  const [contextMenu, setContextMenu] = useState<{
    commitHash: string;
    x: number;
    y: number;
  } | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const rowHeight = Math.max(20, Math.round(ROW_HEIGHT * (uiFontSize / DEFAULT_UI_FONT_SIZE)));
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const pendingFocusHashRef = useRef<string | null>(null);
  const lastAutoRequestedCountRef = useRef<number | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
      }
    };
    const onWindowClick = () => setContextMenu(null);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('click', onWindowClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('click', onWindowClick);
    };
  }, [contextMenu]);

  useEffect(() => {
    setQueryInput(filter.query ?? '');
  }, [filter.query]);

  useEffect(() => {
    setAuthorInput(filter.author ?? '');
  }, [filter.author]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if ((filter.query ?? '') !== queryInput) {
        onFilterChange({ query: queryInput });
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [queryInput, filter.query, onFilterChange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if ((filter.author ?? '') !== authorInput) {
        onFilterChange({ author: authorInput });
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [authorInput, filter.author, onFilterChange]);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => rowHeight,
    overscan: 10,
    initialRect: { width: 800, height: 600 },
    observeElementRect: (instance, cb) =>
      observeElementRect(instance, (rect) => {
        if (rect.width === 0 && rect.height === 0) {
          cb({ width: 800, height: 600 });
          return;
        }
        cb(rect);
      }),
  });

  useEffect(() => {
    rowVirtualizer.measure();
  }, [rowHeight, rowVirtualizer]);

  const virtualItems = rowVirtualizer.getVirtualItems();
  const lastVirtualIndex = virtualItems[virtualItems.length - 1]?.index ?? -1;

  useEffect(() => {
    if (!hasMore) {
      lastAutoRequestedCountRef.current = null;
    }
  }, [hasMore]);

  useEffect(() => {
    if (!hasMore || loadingMore || !onLoadMore || rows.length === 0 || lastVirtualIndex < 0) {
      return;
    }
    if (lastVirtualIndex >= rows.length - 40 && lastAutoRequestedCountRef.current !== rows.length) {
      lastAutoRequestedCountRef.current = rows.length;
      onLoadMore();
    }
  }, [hasMore, loadingMore, onLoadMore, rows.length, lastVirtualIndex]);

  useEffect(() => {
    if (!pendingFocusHashRef.current) return;
    const el = rowRefs.current.get(pendingFocusHashRef.current);
    if (el) {
      el.focus();
      pendingFocusHashRef.current = null;
    }
  }, [rows, selectedCommitHash]);

  const navigateByDelta = (currentIndex: number, delta: number) => {
    const nextIndex = currentIndex + delta;
    if (nextIndex < 0 || nextIndex >= rows.length) return;
    const nextHash = rows[nextIndex]!.commit.hash;
    pendingFocusHashRef.current = nextHash;
    rowVirtualizer.scrollToIndex(nextIndex, { align: 'auto' });
    onSelectCommit(nextHash);
    const existingEl = rowRefs.current.get(nextHash);
    if (existingEl) {
      existingEl.focus();
      pendingFocusHashRef.current = null;
    }
  };

  return (
    <div ref={logContainerRef} className="flex h-full flex-1 overflow-hidden">
      {/* Left/Center: Filters + Virtualized Commit DAG Table */}
      <section className="flex min-w-[50px] flex-1 flex-col overflow-hidden">
        <div
          className="flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="flex min-w-0 flex-1 items-center gap-1.5 rounded border px-2 py-1"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
          >
            <Search size={13} style={{ color: 'var(--text-muted)' }} />
            <input
              aria-label="Search commits"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Text or hash..."
              className="w-full bg-transparent text-xs outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
            {queryInput && (
              <button
                type="button"
                aria-label="Clear commit search"
                onClick={() => {
                  setQueryInput('');
                  onFilterChange({ query: '' });
                }}
              >
                <X size={12} style={{ color: 'var(--text-muted)' }} />
              </button>
            )}
          </div>

          <div
            className="flex w-36 items-center gap-1.5 rounded border px-2 py-1"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
          >
            <User size={12} style={{ color: 'var(--text-muted)' }} />
            <input
              aria-label="Filter by author"
              value={authorInput}
              onChange={(e) => setAuthorInput(e.target.value)}
              placeholder="Author..."
              className="w-full bg-transparent text-xs outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
            {authorInput && (
              <button
                type="button"
                aria-label="Clear author filter"
                onClick={() => {
                  setAuthorInput('');
                  onFilterChange({ author: '' });
                }}
              >
                <X size={12} style={{ color: 'var(--text-muted)' }} />
              </button>
            )}
          </div>

          {filter.branch && (
            <button
              type="button"
              onClick={() => onFilterChange({ branch: undefined })}
              className="flex items-center gap-1 rounded px-2 py-1 text-[11px]"
              style={{ backgroundColor: 'var(--bg-selection)', color: 'var(--text-strong)' }}
            >
              <span>Branch: {filter.branch}</span>
              <X size={11} />
            </button>
          )}
        </div>

        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto">
          {rows.length === 0 ? (
            <div className="p-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              No commits match the active filters
            </div>
          ) : (
            <>
              <div
                className="sticky top-0 z-10 flex h-6 items-center gap-2 border-b px-2 text-[11px] font-semibold uppercase tracking-wide"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <span className="min-w-0 flex-1">Commit</span>
                <span className="hidden w-28 shrink-0 lg:inline">Author</span>
                <span className="hidden w-20 shrink-0 text-right xl:inline">Date</span>
                <span className="w-16 shrink-0 text-right">Hash</span>
              </div>

              <div role="table" aria-label="Commit history" className="min-w-0">
                <div
                  role="rowgroup"
                  style={{
                    height: `${rowVirtualizer.getTotalSize()}px`,
                    position: 'relative',
                    width: '100%',
                  }}
                >
                  {virtualItems.map((virtualRow) => {
                    const row = rows[virtualRow.index]!;
                    const isSelected = row.commit.hash === selectedCommitHash;
                    return (
                      <div
                        key={row.commit.hash}
                        ref={(el) => {
                          if (el) {
                            rowRefs.current.set(row.commit.hash, el);
                          } else {
                            rowRefs.current.delete(row.commit.hash);
                          }
                        }}
                        role="row"
                        aria-selected={isSelected}
                        tabIndex={0}
                        onClick={() => onSelectCommit(row.commit.hash)}
                        onContextMenu={(e) => {
                          if (
                            !onCheckoutCommit &&
                            !onCreateBranchFromCommit &&
                            !onCherryPickCommit
                          ) {
                            return;
                          }
                          e.preventDefault();
                          onSelectCommit(row.commit.hash);
                          setContextMenu({
                            commitHash: row.commit.hash,
                            x: e.clientX,
                            y: e.clientY,
                          });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectCommit(row.commit.hash);
                          } else if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            navigateByDelta(virtualRow.index, 1);
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            navigateByDelta(virtualRow.index, -1);
                          }
                        }}
                        className="flex cursor-pointer items-center gap-2 px-2 text-xs transition-colors hover:bg-[var(--bg-hover)]"
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: `${virtualRow.size}px`,
                          transform: `translateY(${virtualRow.start}px)`,
                          backgroundColor: isSelected ? 'var(--bg-selection)' : 'transparent',
                        }}
                      >
                        <div role="cell" className="flex min-w-0 flex-1 items-center gap-2">
                          <CommitGraphSvg
                            row={row}
                            maxLanes={maxGraphLanes}
                            rowHeight={rowHeight}
                          />
                          <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            {row.commit.refs.map((ref) => {
                              const style = refPillStyle(ref);
                              return (
                                <span
                                  key={`${ref.kind}-${ref.name}`}
                                  className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium"
                                  style={{ backgroundColor: style.bg, color: style.text }}
                                >
                                  {ref.name}
                                </span>
                              );
                            })}
                            <span
                              className="truncate"
                              style={{
                                color: isSelected ? 'var(--text-strong)' : 'var(--text-primary)',
                              }}
                            >
                              {row.commit.subject}
                            </span>
                          </div>
                        </div>

                        <span
                          role="cell"
                          className="hidden w-28 shrink-0 truncate text-[11px] lg:inline"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {row.commit.authorName}
                        </span>
                        <span
                          role="cell"
                          className="hidden w-20 shrink-0 text-right text-[11px] xl:inline"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {row.commit.authoredAt.slice(0, 10)}
                        </span>
                        <span
                          role="cell"
                          className="w-16 shrink-0 text-right font-mono-code text-[11px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {row.commit.shortHash}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {(rows.length > 0 || loadingMore) && (
          <div
            className="flex h-7 shrink-0 items-center justify-between border-t px-3 text-[11px]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <span>
              {rows.length.toLocaleString()}
              {hasMore ? '+' : ''} commits
            </span>
            {loadingMore ? (
              <span>Loading more commits...</span>
            ) : hasMore && onLoadMore ? (
              <button
                type="button"
                onClick={onLoadMore}
                className="rounded border px-2 py-0.5 text-[11px] hover:bg-[var(--bg-hover)]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                Load more commits
              </button>
            ) : null}
          </div>
        )}
      </section>

      <SplitHandle
        orientation="vertical"
        label="Resize commit details panel"
        onDragDelta={(dx) =>
          setDetailsWidth((w) => clampPaneSize(w - dx, logContainerRef.current?.clientWidth ?? 0))
        }
      />

      {/* Right Split: Commit Details + Diff Preview */}
      <aside
        ref={splitContainerRef}
        className="flex shrink-0 flex-col overflow-hidden"
        style={{
          width: `${detailsWidth}px`,
          minWidth: MIN_PANE_SIZE_PX,
          maxWidth: 'calc(100% - 54px)',
        }}
      >
        <div className="overflow-hidden" style={{ height: `${detailsHeightPct}%` }}>
          <CommitDetailsPane
            details={commitDetails}
            selectedFilePath={selectedDiffFile}
            onSelectFile={onSelectCommitFile}
            onCheckoutCommit={onCheckoutCommit}
            onCreateBranchFromCommit={onCreateBranchFromCommit}
            onCherryPickCommit={onCherryPickCommit}
            onInteractiveRebaseFromCommit={onInteractiveRebaseFromCommit}
            {...(onOpenFileHistory ? { onOpenFileHistory } : {})}
            {...(onOpenFileBlame ? { onOpenFileBlame } : {})}
          />
        </div>

        <SplitHandle
          orientation="horizontal"
          label="Resize commit details and diff"
          onDragDelta={(dy) => {
            const totalHeight = splitContainerRef.current?.clientHeight || 500;
            const deltaPct = (dy / totalHeight) * 100;
            setDetailsHeightPct((pct) => clampPanePercent(pct + deltaPct, totalHeight));
          }}
        />

        <div className="min-h-0 flex-1 overflow-hidden">
          <DiffViewer
            diff={activeDiff}
            mode={diffViewMode}
            onModeChange={onDiffModeChange}
            {...(onOpenFileHistory ? { onOpenFileHistory } : {})}
            {...(onOpenFileBlame
              ? {
                  onOpenFileBlame: (path) =>
                    onOpenFileBlame(path, commitDetails?.commit.hash ?? undefined),
                }
              : {})}
          />
        </div>
      </aside>

      {contextMenu && (
        <div
          role="menu"
          aria-label="Commit actions"
          onClick={(e) => e.stopPropagation()}
          className="fixed z-40 min-w-44 rounded border p-1 shadow-xl"
          style={{
            left: contextMenu.x,
            top: contextMenu.y,
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          {onCheckoutCommit && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onCheckoutCommit(contextMenu.commitHash);
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[var(--bg-hover)]"
            >
              <GitBranch size={12} />
              <span>Checkout Commit</span>
            </button>
          )}
          {onCreateBranchFromCommit && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onCreateBranchFromCommit(contextMenu.commitHash);
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[var(--bg-hover)]"
            >
              <Plus size={12} />
              <span>New Branch Here...</span>
            </button>
          )}
          {onCherryPickCommit && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onCherryPickCommit(contextMenu.commitHash);
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[var(--bg-hover)]"
            >
              <GitPullRequestCreate size={12} />
              <span>Cherry-Pick Commit</span>
            </button>
          )}
          {onInteractiveRebaseFromCommit && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onInteractiveRebaseFromCommit(contextMenu.commitHash);
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[var(--bg-hover)]"
            >
              <GitPullRequest size={12} />
              <span>Interactive Rebase...</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
