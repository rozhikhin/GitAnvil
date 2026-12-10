import { useEffect, useRef, useState } from 'react';
import { FileCode2, GitCommitHorizontal, History, X } from 'lucide-react';
import type {
  FileBlameResultDto,
  FileDiffDto,
  FileHistoryEntryDto,
  FileHistoryResultDto,
} from '@shared/ipc/schemas';
import { FilePathLabel } from '../../components/FilePathLabel';
import { SplitHandle } from '../../components/SplitHandle';
import { StatusBadge } from '../../components/StatusBadge';
import { MIN_PANE_SIZE_PX, clampPaneSize } from '../../components/paneSizing';
import type { DiffViewMode } from '../../state/useWorkspaceStore';
import { DiffViewer } from '../diff/DiffViewer';

interface FileHistoryBlameModalProps {
  isOpen: boolean;
  loading: boolean;
  activeTab: 'history' | 'blame';
  filePath: string | null;
  commitHash: string | null;
  history: FileHistoryResultDto | null;
  selectedHistoryHash: string | null;
  historyDiff: FileDiffDto | null;
  historyDiffMode: DiffViewMode;
  blame: FileBlameResultDto | null;
  onSelectTab: (tab: 'history' | 'blame') => void;
  onSelectHistoryRevision: (entry: FileHistoryEntryDto) => void;
  onHistoryDiffModeChange: (mode: DiffViewMode) => void;
  onBlameRevision: (filePath: string, commitHash: string) => void;
  onJumpToCommit: (commitHash: string) => void;
  onClose: () => void;
}

const COMMIT_COLORS = ['#3574f0', '#549159', '#c77d55', '#9c6ade', '#56a8f5', '#d97706'];

function commitAccentColor(hash: string): string {
  let acc = 0;
  for (let i = 0; i < Math.min(hash.length, 8); i++) {
    acc += hash.charCodeAt(i);
  }
  return COMMIT_COLORS[acc % COMMIT_COLORS.length] ?? '#3574f0';
}

export function FileHistoryBlameModal({
  isOpen,
  loading,
  activeTab,
  filePath,
  commitHash,
  history,
  selectedHistoryHash,
  historyDiff,
  historyDiffMode,
  blame,
  onSelectTab,
  onSelectHistoryRevision,
  onHistoryDiffModeChange,
  onBlameRevision,
  onJumpToCommit,
  onClose,
}: FileHistoryBlameModalProps) {
  const [revisionsWidth, setRevisionsWidth] = useState(384);
  const historySplitRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !filePath) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="File History and Annotate"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <History size={15} style={{ color: 'var(--accent)' }} />
            <div className="min-w-0 max-w-md text-xs font-semibold">
              <FilePathLabel path={filePath} />
            </div>
            {commitHash && (
              <span
                className="rounded px-1.5 py-0.5 font-mono-code text-[10px]"
                style={{ backgroundColor: 'var(--bg-selection)', color: 'var(--text-strong)' }}
              >
                @ {commitHash.slice(0, 7)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="File inspector modes"
              className="flex overflow-hidden rounded border"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'history'}
                onClick={() => onSelectTab('history')}
                className="px-2.5 py-1 text-xs font-medium"
                style={{
                  backgroundColor:
                    activeTab === 'history' ? 'var(--bg-selection)' : 'var(--bg-surface)',
                  color: activeTab === 'history' ? 'var(--text-strong)' : 'var(--text-secondary)',
                }}
              >
                File History
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'blame'}
                onClick={() => onSelectTab('blame')}
                className="px-2.5 py-1 text-xs font-medium"
                style={{
                  backgroundColor:
                    activeTab === 'blame' ? 'var(--bg-selection)' : 'var(--bg-surface)',
                  color: activeTab === 'blame' ? 'var(--text-strong)' : 'var(--text-secondary)',
                }}
              >
                Annotate (Blame)
              </button>
            </div>

            <button
              type="button"
              aria-label="Close file inspector"
              onClick={onClose}
              className="rounded p-1 hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {loading ? (
            <div
              className="flex flex-1 items-center justify-center text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              Loading {activeTab === 'history' ? 'file history' : 'git blame annotations'}...
            </div>
          ) : activeTab === 'history' ? (
            <div ref={historySplitRef} className="flex min-h-0 flex-1 overflow-hidden">
              {/* Revisions list */}
              <aside
                aria-label="File revisions"
                className="shrink-0 overflow-x-hidden overflow-y-auto border-r p-2"
                style={{
                  width: revisionsWidth,
                  minWidth: MIN_PANE_SIZE_PX,
                  maxWidth: 'calc(100% - 54px)',
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                {!history || history.entries.length === 0 ? (
                  <div className="p-4 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                    No commit history found for this file
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {history.entries.map((entry) => {
                      const active = entry.commit.hash === selectedHistoryHash;
                      return (
                        <div
                          key={`${entry.commit.hash}-${entry.pathAtCommit}`}
                          className="rounded border p-2 text-xs transition-colors"
                          style={{
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            backgroundColor: active ? 'var(--bg-selection)' : 'var(--bg-elevated)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectHistoryRevision(entry)}
                            className="w-full text-left"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="truncate font-semibold"
                                style={{ color: 'var(--text-strong)' }}
                              >
                                {entry.commit.subject}
                              </span>
                              <StatusBadge status={entry.status} />
                            </div>
                            <div
                              className="mt-1 flex items-center justify-between gap-2 text-[11px]"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              <span className="truncate">{entry.commit.authorName}</span>
                              <span className="shrink-0 font-mono-code">
                                {entry.commit.shortHash}
                              </span>
                            </div>
                            {entry.previousPath && (
                              <div
                                className="mt-1 truncate font-mono-code text-[10px]"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {entry.previousPath} → {entry.pathAtCommit}
                              </div>
                            )}
                          </button>

                          <div className="mt-1.5 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onJumpToCommit(entry.commit.hash)}
                              className="flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] hover:bg-[var(--bg-hover)]"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <GitCommitHorizontal size={10} />
                              <span>Jump to Commit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onBlameRevision(entry.pathAtCommit, entry.commit.hash)}
                              className="flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] hover:bg-[var(--bg-hover)]"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <FileCode2 size={10} />
                              <span>Blame</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </aside>

              <SplitHandle
                orientation="vertical"
                label="Resize file revisions panel"
                onDragDelta={(dx) =>
                  setRevisionsWidth((w) =>
                    clampPaneSize(w + dx, historySplitRef.current?.clientWidth ?? 0),
                  )
                }
              />

              {/* Revision Diff */}
              <section className="min-w-[50px] flex-1 overflow-hidden">
                <DiffViewer
                  diff={historyDiff}
                  mode={historyDiffMode}
                  onModeChange={onHistoryDiffModeChange}
                />
              </section>
            </div>
          ) : (
            <div
              aria-label="Blame annotations"
              className="flex-1 overflow-auto font-mono-code text-xs"
              style={{ backgroundColor: 'var(--bg-canvas)' }}
            >
              {!blame || blame.lines.length === 0 ? (
                <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  No blame annotations available for this file
                </div>
              ) : (
                <div className="min-w-max">
                  {blame.lines.map((line, index) => {
                    const prev = index > 0 ? blame.lines[index - 1] : undefined;
                    const isGroupStart = !prev || prev.commitHash !== line.commitHash;
                    const accent = line.isUncommitted
                      ? 'var(--status-untracked)'
                      : commitAccentColor(line.commitHash);
                    const dateLabel = line.authoredAt.slice(0, 10);

                    return (
                      <div
                        key={line.lineNumber}
                        className="flex items-stretch border-b border-transparent hover:bg-[var(--bg-hover)]"
                      >
                        {/* Blame Gutter */}
                        <div
                          className="flex w-72 shrink-0 items-center gap-2 border-r px-2 py-0.5 font-sans text-[11px]"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-surface)',
                            borderLeftWidth: '3px',
                            borderLeftStyle: 'solid',
                            borderLeftColor: accent,
                          }}
                        >
                          {isGroupStart ? (
                            line.isUncommitted ? (
                              <span
                                className="truncate italic"
                                style={{ color: 'var(--status-untracked)' }}
                              >
                                Uncommitted
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Jump to commit ${line.shortHash} (line ${line.lineNumber})`}
                                title={`${line.shortHash} — ${line.summary}`}
                                onClick={() => onJumpToCommit(line.commitHash)}
                                className="flex min-w-0 flex-1 items-center justify-between gap-1.5 text-left hover:underline"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                <span className="shrink-0 font-mono-code text-[10px] text-[var(--accent)]">
                                  {line.shortHash}
                                </span>
                                <span className="min-w-0 flex-1 truncate">{line.authorName}</span>
                                <span
                                  className="shrink-0 text-[10px]"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  {dateLabel}
                                </span>
                              </button>
                            )
                          ) : (
                            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              &nbsp;
                            </span>
                          )}
                        </div>

                        {/* Line Number */}
                        <div
                          className="w-12 shrink-0 select-none border-r px-2 py-0.5 text-right text-[11px]"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {line.lineNumber}
                        </div>

                        {/* Source Line */}
                        <div className="whitespace-pre px-3 py-0.5 text-[11px]">{line.content}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
