import { useRef, useState } from 'react';
import { ArchiveRestore, Layers, Play, Plus, Trash2, X } from 'lucide-react';
import type { FileDiffDto, ShelfEntryDto } from '@shared/ipc/schemas';
import { FilePathLabel } from '../../components/FilePathLabel';
import { SplitHandle } from '../../components/SplitHandle';
import { StatusBadge } from '../../components/StatusBadge';
import {
  MIN_PANE_SIZE_PX,
  SPLIT_HANDLE_SIZE_PX,
  clampPaneSize,
} from '../../components/paneSizing';
import type { DiffViewMode } from '../../state/useWorkspaceStore';
import { DiffViewer } from '../diff/DiffViewer';

interface ShelfPanelProps {
  entries: ShelfEntryDto[];
  selectedFilePath?: string | null;
  activeDiff?: FileDiffDto | null;
  diffViewMode?: DiffViewMode;
  loading?: boolean;
  onSelectFile?: (shelfId: string, filePath: string) => void;
  onDiffModeChange?: (mode: DiffViewMode) => void;
  onCreateShelf?: (name: string, includeUntracked: boolean) => Promise<boolean>;
  onApplyShelf?: (shelfId: string, pop: boolean) => Promise<boolean>;
  onDropShelf?: (shelfId: string) => Promise<boolean>;
}

export function ShelfPanel({
  entries,
  selectedFilePath,
  activeDiff,
  diffViewMode = 'unified',
  loading = false,
  onSelectFile,
  onDiffModeChange,
  onCreateShelf,
  onApplyShelf,
  onDropShelf,
}: ShelfPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [listWidth, setListWidth] = useState(300);
  const [filesPaneWidth, setFilesPaneWidth] = useState(320);
  const [createOpen, setCreateOpen] = useState(false);
  const [shelfName, setShelfName] = useState('');
  const [includeUntracked, setIncludeUntracked] = useState(true);
  const outerRef = useRef<HTMLDivElement | null>(null);
  const detailContainerRef = useRef<HTMLDivElement | null>(null);

  const selected = entries.find((e) => e.id === selectedId) ?? entries[0] ?? null;

  const handleSelectEntry = (entry: ShelfEntryDto) => {
    setSelectedId(entry.id);
    if (entry.files[0] && onSelectFile) {
      onSelectFile(entry.id, entry.files[0].path);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shelfName.trim() || !onCreateShelf) return;
    const ok = await onCreateShelf(shelfName.trim(), includeUntracked);
    if (ok) {
      setShelfName('');
      setCreateOpen(false);
    }
  };

  return (
    <div ref={outerRef} className="flex h-full flex-1 overflow-hidden">
      <aside
        className="shrink-0 overflow-x-hidden overflow-y-auto border-r p-2"
        style={{
          width: listWidth,
          minWidth: MIN_PANE_SIZE_PX,
          maxWidth: selected ? 'calc(100% - 108px)' : 'calc(100% - 54px)',
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mb-2 flex items-center justify-between px-2">
          <span
            className="text-xs font-semibold uppercase tracking-wide"
            style={{ color: 'var(--text-secondary)' }}
          >
            Shelved Changes ({entries.length})
          </span>
          {onCreateShelf && (
            <button
              type="button"
              aria-label="New shelf"
              title="Shelve current working tree changes"
              onClick={() => setCreateOpen((prev) => !prev)}
              className="flex h-5 w-5 items-center justify-center rounded hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--accent)' }}
            >
              <Plus size={13} />
            </button>
          )}
        </div>

        {createOpen && onCreateShelf && (
          <form
            onSubmit={(e) => void handleCreateSubmit(e)}
            className="mb-2 space-y-2 rounded border p-2 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <input
              autoFocus
              aria-label="Shelf name"
              value={shelfName}
              onChange={(e) => setShelfName(e.target.value)}
              placeholder="Shelf description..."
              className="w-full rounded border px-2 py-1 text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-strong)',
              }}
            />
            <label
              className="flex items-center gap-1.5 text-[11px]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <input
                type="checkbox"
                checked={includeUntracked}
                onChange={(e) => setIncludeUntracked(e.target.checked)}
              />
              <span>Include untracked files</span>
            </label>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                aria-label="Cancel new shelf"
                onClick={() => setCreateOpen(false)}
                className="rounded border px-2 py-0.5 text-[11px] hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <X size={11} />
              </button>
              <button
                type="submit"
                disabled={!shelfName.trim() || loading}
                className="rounded px-2 py-0.5 text-[11px] font-medium disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                Shelve
              </button>
            </div>
          </form>
        )}

        {entries.length === 0 ? (
          <div className="px-2 py-6 text-xs" style={{ color: 'var(--text-muted)' }}>
            No shelved or stashed patches in this repository
          </div>
        ) : (
          entries.map((entry) => {
            const active = selected?.id === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectEntry(entry)}
                className="mb-1 flex w-full flex-col rounded border p-2.5 text-left transition-colors hover:bg-[var(--bg-hover)]"
                style={{
                  backgroundColor: active ? 'var(--bg-selection)' : 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span
                  className="truncate text-xs font-medium"
                  style={{ color: 'var(--text-strong)' }}
                >
                  {entry.name}
                </span>
                <span className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {entry.branchName} · {entry.files.length} file(s)
                </span>
              </button>
            );
          })
        )}
      </aside>

      <SplitHandle
        orientation="vertical"
        label="Resize shelf list"
        onDragDelta={(delta) =>
          setListWidth((w) =>
            clampPaneSize(
              w + delta,
              outerRef.current?.clientWidth ?? 0,
              selected
                ? MIN_PANE_SIZE_PX * 2 + SPLIT_HANDLE_SIZE_PX * 2
                : MIN_PANE_SIZE_PX + SPLIT_HANDLE_SIZE_PX,
            ),
          )
        }
      />

      {!selected ? (
        <section
          className="flex min-w-[50px] flex-1 flex-col items-center justify-center gap-2 text-xs"
          style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
        >
          <Layers size={24} />
          <span>Select a shelved patch to inspect its files</span>
        </section>
      ) : (
        <div ref={detailContainerRef} className="flex min-w-[50px] flex-1 overflow-hidden">
          <section
            className="shrink-0 overflow-x-hidden overflow-y-auto border-r p-4"
            style={{
              width: filesPaneWidth,
              minWidth: MIN_PANE_SIZE_PX,
              maxWidth: 'calc(100% - 54px)',
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h2 className="truncate text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
              {selected.name}
            </h2>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Shelved from <span className="font-mono-code">{selected.branchName}</span> on{' '}
              {new Date(selected.createdAt).toLocaleString()}
            </p>

            {(onApplyShelf || onDropShelf) && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {onApplyShelf && (
                  <>
                    <button
                      type="button"
                      disabled={loading}
                      aria-label="Apply shelf"
                      onClick={() => void onApplyShelf(selected.id, false)}
                      className="flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium disabled:opacity-50"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                    >
                      <Play size={11} />
                      <span>Apply</span>
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      aria-label="Pop shelf"
                      onClick={() => void onApplyShelf(selected.id, true)}
                      className="flex items-center gap-1 rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <ArchiveRestore size={11} />
                      <span>Pop</span>
                    </button>
                  </>
                )}
                {onDropShelf && (
                  <button
                    type="button"
                    disabled={loading}
                    aria-label="Drop shelf"
                    onClick={() => void onDropShelf(selected.id)}
                    className="flex items-center gap-1 rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--status-deleted)',
                    }}
                  >
                    <Trash2 size={11} />
                    <span>Drop</span>
                  </button>
                )}
              </div>
            )}

            <div className="mt-4 space-y-1.5">
              {selected.files.map((file) => {
                const isSelectedFile = selectedFilePath === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    aria-pressed={isSelectedFile}
                    onClick={() => onSelectFile?.(selected.id, file.path)}
                    className="flex w-full items-center justify-between gap-2 rounded border px-3 py-2 text-left text-xs transition-colors hover:bg-[var(--bg-hover)]"
                    style={{
                      backgroundColor: isSelectedFile ? 'var(--bg-selection)' : 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <StatusBadge status={file.status} />
                      <FilePathLabel path={file.path} />
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-[11px]">
                      {file.insertions !== null && (
                        <span style={{ color: 'var(--status-added)' }}>+{file.insertions}</span>
                      )}
                      {file.deletions !== null && (
                        <span style={{ color: 'var(--status-conflicted)' }}>-{file.deletions}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <SplitHandle
            orientation="vertical"
            label="Resize shelf diff viewer"
            onDragDelta={(delta) =>
              setFilesPaneWidth((w) =>
                clampPaneSize(w + delta, detailContainerRef.current?.clientWidth ?? 0),
              )
            }
          />

          <div className="flex min-w-[50px] flex-1 overflow-hidden">
            <DiffViewer
              diff={activeDiff ?? null}
              mode={diffViewMode}
              onModeChange={onDiffModeChange ?? (() => {})}
            />
          </div>
        </div>
      )}
    </div>
  );
}
