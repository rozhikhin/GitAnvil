import { useState } from 'react';
import { Layers } from 'lucide-react';
import type { FileDiffDto, ShelfEntryDto } from '@shared/ipc/schemas';
import { FilePathLabel } from '../../components/FilePathLabel';
import { SplitHandle } from '../../components/SplitHandle';
import { StatusBadge } from '../../components/StatusBadge';
import type { DiffViewMode } from '../../state/useWorkspaceStore';
import { DiffViewer } from '../diff/DiffViewer';

interface ShelfPanelProps {
  entries: ShelfEntryDto[];
  selectedFilePath?: string | null;
  activeDiff?: FileDiffDto | null;
  diffViewMode?: DiffViewMode;
  onSelectFile?: (shelfId: string, filePath: string) => void;
  onDiffModeChange?: (mode: DiffViewMode) => void;
}

export function ShelfPanel({
  entries,
  selectedFilePath,
  activeDiff,
  diffViewMode = 'unified',
  onSelectFile,
  onDiffModeChange,
}: ShelfPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [listWidth, setListWidth] = useState(300);
  const [filesPaneWidth, setFilesPaneWidth] = useState(320);

  const selected = entries.find((e) => e.id === selectedId) ?? entries[0] ?? null;

  const handleSelectEntry = (entry: ShelfEntryDto) => {
    setSelectedId(entry.id);
    if (entry.files[0] && onSelectFile) {
      onSelectFile(entry.id, entry.files[0].path);
    }
  };

  return (
    <div className="flex h-full flex-1 overflow-hidden">
      <aside
        className="shrink-0 overflow-y-auto border-r p-2"
        style={{
          width: listWidth,
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide"
          style={{ color: 'var(--text-secondary)' }}
        >
          Shelved Changes ({entries.length})
        </div>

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
        onDragDelta={(delta) => setListWidth((w) => Math.max(200, Math.min(460, w + delta)))}
      />

      {!selected ? (
        <section
          className="flex flex-1 flex-col items-center justify-center gap-2 text-xs"
          style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
        >
          <Layers size={24} />
          <span>Select a shelved patch to inspect its files</span>
        </section>
      ) : (
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <section
            className="shrink-0 overflow-y-auto border-r p-4"
            style={{
              width: filesPaneWidth,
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
              setFilesPaneWidth((w) => Math.max(220, Math.min(520, w + delta)))
            }
          />

          <div className="flex min-w-0 flex-1 overflow-hidden">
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
