import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckSquare,
  FolderPlus,
  GitCommitHorizontal,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ChangelistDto, FileDiffDto } from '@shared/ipc/schemas';
import { FilePathLabel } from '../../components/FilePathLabel';
import { SplitHandle } from '../../components/SplitHandle';
import { StatusBadge } from '../../components/StatusBadge';
import { MIN_PANE_SIZE_PX, clampPaneSize } from '../../components/paneSizing';
import type { DiffViewMode } from '../../state/useWorkspaceStore';
import { DiffViewer } from '../diff/DiffViewer';

interface CommitPanelProps {
  changelists: ChangelistDto[];
  selectedDiffFile: string | null;
  activeDiff: FileDiffDto | null;
  diffViewMode: DiffViewMode;
  diffScope?: 'unstaged' | 'staged';
  loading: boolean;
  headCommitSubject?: string;
  headCommitBody?: string;
  onSelectFile: (filePath: string) => void;
  onDiffModeChange: (mode: DiffViewMode) => void;
  onDiffScopeChange?: (scope: 'unstaged' | 'staged') => void;
  onStageHunk?: (hunkIndex: number, selectedLineIndices?: number[]) => void;
  onUnstageHunk?: (hunkIndex: number, selectedLineIndices?: number[]) => void;
  onRevertHunk?: (hunkIndex: number, selectedLineIndices?: number[]) => void;
  onShelveFiles?: (paths: string[]) => Promise<boolean>;
  onResolveConflict?: (filePath: string) => void;
  onOpenFileHistory?: (filePath: string) => void;
  onOpenFileBlame?: (filePath: string) => void;
  onCreateChangelist: (name: string) => Promise<boolean>;
  onMoveFile: (filePath: string, targetChangelistId: string) => Promise<void>;
  onSetActiveChangelist: (changelistId: string) => Promise<void>;
  onDeleteChangelist?: (changelistId: string) => Promise<void>;
  onCommit: (message: string, paths: string[], amend: boolean) => Promise<boolean>;
}

export function CommitPanel({
  changelists,
  selectedDiffFile,
  activeDiff,
  diffViewMode,
  diffScope = 'unstaged',
  loading,
  headCommitSubject,
  headCommitBody,
  onSelectFile,
  onDiffModeChange,
  onDiffScopeChange,
  onStageHunk,
  onUnstageHunk,
  onRevertHunk,
  onShelveFiles,
  onResolveConflict,
  onOpenFileHistory,
  onOpenFileBlame,
  onCreateChangelist,
  onMoveFile,
  onSetActiveChangelist,
  onDeleteChangelist,
  onCommit,
}: CommitPanelProps) {
  const allFilePaths = useMemo(
    () => changelists.flatMap((cl) => cl.files.map((f) => f.path)),
    [changelists],
  );

  const [checkedPaths, setCheckedPaths] = useState<Set<string>>(() => new Set(allFilePaths));
  const knownPathsRef = useRef<Set<string>>(new Set(allFilePaths));

  const [message, setMessage] = useState('');
  const [amend, setAmend] = useState(false);
  const [checkTodos, setCheckTodos] = useState(true);
  const [todoWarningCount, setTodoWarningCount] = useState<number | null>(null);
  const [newListOpen, setNewListOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState(384);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCheckedPaths((prev) => {
      const next = new Set<string>();
      const nextKnown = new Set<string>();
      for (const path of allFilePaths) {
        nextKnown.add(path);
        // Preserve explicit user selection; only auto-check brand-new files appearing in working tree
        if (prev.has(path) || !knownPathsRef.current.has(path)) {
          next.add(path);
        }
      }
      knownPathsRef.current = nextKnown;
      return next;
    });
  }, [allFilePaths]);

  const subjectLength = (message.split('\n')[0] ?? '').trim().length;
  const subjectTooLong = subjectLength > 72;

  const toggleFile = (filePath: string) => {
    setCheckedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(filePath)) {
        next.delete(filePath);
      } else {
        next.add(filePath);
      }
      return next;
    });
  };

  const toggleChangelistFiles = (cl: ChangelistDto) => {
    const paths = cl.files.map((f) => f.path);
    if (paths.length === 0) return;
    setCheckedPaths((prev) => {
      const allChecked = paths.every((p) => prev.has(p));
      const next = new Set(prev);
      for (const p of paths) {
        if (allChecked) {
          next.delete(p);
        } else {
          next.add(p);
        }
      }
      return next;
    });
  };

  const handleToggleAmend = (checked: boolean) => {
    setAmend(checked);
    setLocalValidationError(null);
    if (checked && !message.trim() && headCommitSubject) {
      const fullHeadMessage = headCommitBody?.trim()
        ? `${headCommitSubject}\n\n${headCommitBody.trim()}`
        : headCommitSubject;
      setMessage(fullHeadMessage);
    }
  };

  const handleCreateChangelist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const created = await onCreateChangelist(newListName.trim());
    if (created) {
      setNewListName('');
      setNewListOpen(false);
    }
  };

  const executeCommit = async (bypassTodoCheck: boolean) => {
    if (!message.trim()) {
      setLocalValidationError('Please enter a commit message');
      return;
    }
    const selected = allFilePaths.filter((p) => checkedPaths.has(p));
    if (selected.length === 0 && !amend) {
      setLocalValidationError('Select at least one file to commit');
      return;
    }

    if (checkTodos && !bypassTodoCheck && activeDiff && selected.includes(activeDiff.filePath)) {
      const todoCount = activeDiff.hunks
        .flatMap((h) => h.lines)
        .filter((l) => l.kind === 'add' && /\b(TODO|FIXME)\b/.test(l.content)).length;
      if (todoCount > 0) {
        setTodoWarningCount(todoCount);
        return;
      }
    }

    setTodoWarningCount(null);
    setLocalValidationError(null);
    const success = await onCommit(message, selected, amend);
    if (success) {
      setMessage('');
      setAmend(false);
    }
  };

  const handleCommitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeCommit(false);
  };

  const canCommit = !loading && (amend || checkedPaths.size > 0);

  return (
    <div ref={containerRef} className="flex h-full flex-1 overflow-hidden">
      {/* Left: Commit & Changelists Tool Window */}
      <aside
        aria-label="Commit Panel"
        className="flex shrink-0 flex-col overflow-hidden"
        style={{
          width: `${sidebarWidth}px`,
          minWidth: MIN_PANE_SIZE_PX,
          maxWidth: 'calc(100% - 54px)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-3 py-2"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span
            className="text-xs font-semibold uppercase tracking-wide"
            style={{ color: 'var(--text-secondary)' }}
          >
            Changelists
          </span>
          <div className="flex items-center gap-1">
            {onShelveFiles && (
              <button
                type="button"
                disabled={loading || checkedPaths.size === 0}
                onClick={() => void onShelveFiles(allFilePaths.filter((p) => checkedPaths.has(p)))}
                title="Shelve checked files"
                className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] hover:bg-[var(--bg-hover)] disabled:opacity-45"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Archive size={11} />
                <span>Shelve Checked</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setNewListOpen((prev) => !prev)}
              className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--accent)' }}
            >
              <Plus size={12} />
              <span>New Changelist</span>
            </button>
          </div>
        </div>

        {newListOpen && (
          <form
            onSubmit={handleCreateChangelist}
            className="flex items-center gap-1.5 border-b p-2"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FolderPlus size={13} style={{ color: 'var(--text-secondary)' }} />
            <input
              autoFocus
              aria-label="New changelist name"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setNewListOpen(false);
                  setNewListName('');
                }
              }}
              placeholder="Changelist name..."
              className="flex-1 rounded border px-2 py-1 text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-strong)',
              }}
            />
            <button
              type="submit"
              className="rounded px-2 py-1 text-xs font-medium"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              Add
            </button>
            <button
              type="button"
              aria-label="Cancel new changelist"
              onClick={() => {
                setNewListOpen(false);
                setNewListName('');
              }}
              className="rounded p-1 hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-muted)' }}
            >
              <X size={12} />
            </button>
          </form>
        )}

        <div className="flex-1 overflow-y-auto p-2 text-xs">
          {changelists.map((cl) => {
            const clPaths = cl.files.map((f) => f.path);
            const checkedInList = clPaths.filter((p) => checkedPaths.has(p)).length;
            const allClChecked = clPaths.length > 0 && checkedInList === clPaths.length;
            const someClChecked = checkedInList > 0 && checkedInList < clPaths.length;

            return (
              <div key={cl.id} className="mb-3">
                <div className="mb-1 flex items-center justify-between px-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <input
                      type="checkbox"
                      aria-label={`Toggle all files in ${cl.name}`}
                      checked={allClChecked}
                      disabled={clPaths.length === 0}
                      ref={(el) => {
                        if (el) el.indeterminate = someClChecked;
                      }}
                      onChange={() => toggleChangelistFiles(cl)}
                      className="accent-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => void onSetActiveChangelist(cl.id)}
                      className="flex min-w-0 items-center gap-1.5 text-left font-semibold"
                      style={{
                        color: cl.isActive ? 'var(--text-strong)' : 'var(--text-secondary)',
                      }}
                    >
                      <span className="truncate">{cl.name}</span>
                      <span
                        className="text-[11px] font-normal"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        ({cl.files.length})
                      </span>
                      {cl.isActive && (
                        <span
                          className="rounded px-1 py-0.5 text-[9px] uppercase"
                          style={{
                            backgroundColor: 'var(--bg-selection)',
                            color: 'var(--text-strong)',
                          }}
                        >
                          Active
                        </span>
                      )}
                    </button>
                  </div>

                  {!cl.isDefault && onDeleteChangelist && (
                    <button
                      type="button"
                      aria-label={`Delete changelist ${cl.name}`}
                      title={`Delete ${cl.name}`}
                      onClick={() => void onDeleteChangelist(cl.id)}
                      className="rounded p-1 hover:bg-[var(--bg-hover)]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>

                {cl.files.length === 0 ? (
                  <div className="px-2 py-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    No files in this changelist
                  </div>
                ) : (
                  cl.files.map((file) => {
                    const isInspected = selectedDiffFile === file.path;
                    return (
                      <div
                        key={file.path}
                        className="group flex items-center gap-1.5 rounded px-1.5 py-1 hover:bg-[var(--bg-hover)]"
                        style={{
                          backgroundColor: isInspected ? 'var(--bg-selection)' : 'transparent',
                        }}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${file.path}`}
                          checked={checkedPaths.has(file.path)}
                          onChange={() => toggleFile(file.path)}
                          className="accent-[var(--accent)]"
                        />
                        <StatusBadge status={file.status} />
                        <button
                          type="button"
                          onClick={() => onSelectFile(file.path)}
                          className="min-w-0 flex-1 text-left"
                          title={file.path}
                        >
                          <FilePathLabel path={file.path} />
                        </button>
                        {file.status === 'conflicted' && onResolveConflict && (
                          <button
                            type="button"
                            onClick={() => onResolveConflict(file.path)}
                            className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--status-conflicted)',
                              color: '#ffffff',
                            }}
                          >
                            Resolve...
                          </button>
                        )}
                        {file.staged && (
                          <span
                            className="shrink-0 rounded px-1 py-0.5 text-[9px] font-semibold uppercase"
                            style={{
                              backgroundColor: 'var(--diff-add-bg)',
                              color: 'var(--status-added)',
                            }}
                          >
                            Staged
                          </span>
                        )}

                        {changelists.length > 1 && (
                          <select
                            aria-label={`Move ${file.path} to changelist`}
                            value={cl.id}
                            onChange={(e) => void onMoveFile(file.path, e.target.value)}
                            className="max-w-28 rounded border px-1 py-0.5 text-[10px] opacity-80 group-hover:opacity-100"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {changelists.map((target) => (
                              <option key={target.id} value={target.id}>
                                {target.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleCommitSubmit}
          className="shrink-0 border-t p-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Commit Message
            </span>
            <span
              style={{
                color: subjectTooLong ? 'var(--status-untracked)' : 'var(--text-muted)',
              }}
            >
              {subjectLength}/72
            </span>
          </div>

          <textarea
            aria-label="Commit message"
            rows={4}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (localValidationError) setLocalValidationError(null);
              if (todoWarningCount !== null) setTodoWarningCount(null);
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                void executeCommit(false);
              }
            }}
            placeholder="Describe your changes (Ctrl+Enter to commit)..."
            className="w-full resize-none rounded border p-2 font-mono-code text-xs outline-none focus:border-[var(--accent)]"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-strong)',
            }}
          />

          {localValidationError && (
            <div className="mt-1 text-[11px]" style={{ color: 'var(--status-conflicted)' }}>
              {localValidationError}
            </div>
          )}

          {todoWarningCount !== null && (
            <div
              className="mt-2 flex items-center justify-between gap-2 rounded border px-2 py-1.5 text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--status-untracked)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="flex items-center gap-1.5">
                <AlertTriangle size={12} style={{ color: 'var(--status-untracked)' }} />
                <span>Found {todoWarningCount} added TODO/FIXME comment(s).</span>
              </span>
              <button
                type="button"
                onClick={() => void executeCommit(true)}
                className="shrink-0 rounded px-2 py-0.5 font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                Commit Anyway
              </button>
            </div>
          )}

          <div
            className="mt-2 flex items-center justify-between text-[11px]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={amend}
                onChange={(e) => handleToggleAmend(e.target.checked)}
              />
              <span>Amend last commit</span>
            </label>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={checkTodos}
                onChange={(e) => setCheckTodos(e.target.checked)}
              />
              <CheckSquare size={11} />
              <span>Check TODOs</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={!canCommit}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded bg-[var(--accent)] py-1.5 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <GitCommitHorizontal size={14} />
            <span>
              {amend ? `Amend Commit (${checkedPaths.size})` : `Commit (${checkedPaths.size})`}
            </span>
          </button>
        </form>
      </aside>

      <SplitHandle
        orientation="vertical"
        label="Resize commit panel"
        onDragDelta={(dx) =>
          setSidebarWidth((w) => clampPaneSize(w + dx, containerRef.current?.clientWidth ?? 0))
        }
      />

      {/* Right: Diff Viewer */}
      <section className="min-w-[50px] flex-1 overflow-hidden">
        <DiffViewer
          diff={activeDiff}
          mode={diffViewMode}
          diffScope={diffScope}
          onModeChange={onDiffModeChange}
          {...(onDiffScopeChange ? { onDiffScopeChange } : {})}
          {...(onStageHunk ? { onStageHunk } : {})}
          {...(onUnstageHunk ? { onUnstageHunk } : {})}
          {...(onRevertHunk ? { onRevertHunk } : {})}
          {...(onOpenFileHistory ? { onOpenFileHistory } : {})}
          {...(onOpenFileBlame ? { onOpenFileBlame } : {})}
        />
      </section>
    </div>
  );
}
