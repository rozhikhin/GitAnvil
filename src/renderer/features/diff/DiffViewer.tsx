import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Columns2, FileCode2, Rows2 } from 'lucide-react';
import type { DiffLineDto, FileDiffDto } from '@shared/ipc/schemas';
import type { DiffViewMode } from '../../state/useWorkspaceStore';

interface DiffViewerProps {
  diff: FileDiffDto | null;
  mode: DiffViewMode;
  onModeChange: (mode: DiffViewMode) => void;
}

export function DiffViewer({ diff, mode, onModeChange }: DiffViewerProps) {
  const [activeHunkIndex, setActiveHunkIndex] = useState(0);
  const hunkRefs = useRef<Array<HTMLDivElement | null>>([]);
  const diffFileKey = diff?.filePath ?? '';
  const hunkCount = diff?.hunks.length ?? 0;

  useEffect(() => {
    setActiveHunkIndex(0);
    hunkRefs.current = [];
  }, [diffFileKey, hunkCount]);

  if (!diff) {
    return (
      <div
        className="flex h-full flex-col items-center justify-center gap-2 p-6 text-xs"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
      >
        <FileCode2 size={24} />
        <span>Select a modified file to inspect its diff</span>
      </div>
    );
  }

  const jumpToHunk = (nextIndex: number) => {
    if (diff.hunks.length === 0) return;
    const bounded = Math.max(0, Math.min(diff.hunks.length - 1, nextIndex));
    setActiveHunkIndex(bounded);
    const el = hunkRefs.current[bounded];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  };

  return (
    <div
      className="flex h-full flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <header
        className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-1.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
          <span
            className="min-w-0 truncate font-mono-code text-xs font-medium"
            style={{ color: 'var(--text-strong)' }}
            title={diff.filePath}
          >
            {diff.filePath}
          </span>
          <span
            className="shrink-0 text-[11px] font-semibold"
            style={{ color: 'var(--status-added)' }}
          >
            +{diff.additions}
          </span>
          <span
            className="shrink-0 text-[11px] font-semibold"
            style={{ color: 'var(--status-conflicted)' }}
          >
            -{diff.deletions}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {diff.hunks.length > 0 && (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                title="Previous hunk"
                aria-label="Previous hunk"
                disabled={activeHunkIndex <= 0}
                onClick={() => jumpToHunk(activeHunkIndex - 1)}
                className="rounded p-1 hover:bg-[var(--bg-hover)] disabled:opacity-40"
              >
                <ChevronUp size={13} />
              </button>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {Math.min(activeHunkIndex + 1, diff.hunks.length)}/{diff.hunks.length}
              </span>
              <button
                type="button"
                title="Next hunk"
                aria-label="Next hunk"
                disabled={activeHunkIndex >= diff.hunks.length - 1}
                onClick={() => jumpToHunk(activeHunkIndex + 1)}
                className="rounded p-1 hover:bg-[var(--bg-hover)] disabled:opacity-40"
              >
                <ChevronDown size={13} />
              </button>
            </div>
          )}

          <div
            className="flex overflow-hidden rounded border"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => onModeChange('side-by-side')}
              className="flex items-center gap-1 px-2 py-1 text-[11px]"
              style={{
                backgroundColor:
                  mode === 'side-by-side' ? 'var(--bg-selection)' : 'var(--bg-elevated)',
                color: mode === 'side-by-side' ? 'var(--text-strong)' : 'var(--text-secondary)',
              }}
            >
              <Columns2 size={12} />
              <span>Side-by-Side</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange('unified')}
              className="flex items-center gap-1 px-2 py-1 text-[11px]"
              style={{
                backgroundColor: mode === 'unified' ? 'var(--bg-selection)' : 'var(--bg-elevated)',
                color: mode === 'unified' ? 'var(--text-strong)' : 'var(--text-secondary)',
              }}
            >
              <Rows2 size={12} />
              <span>Unified</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-auto font-mono-code text-xs leading-5">
        {diff.isBinary ? (
          <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            Binary file modified (diff preview unavailable)
          </div>
        ) : diff.hunks.length === 0 ? (
          <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            No textual differences in this file
          </div>
        ) : (
          diff.hunks.map((hunk, idx) => (
            <div
              key={`${hunk.header}-${idx}`}
              ref={(el) => {
                hunkRefs.current[idx] = el;
              }}
              className="min-w-full w-max border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div
                className="px-3 py-1 text-[11px]"
                style={{
                  backgroundColor: 'var(--diff-hunk-bg)',
                  color: 'var(--diff-hunk-text)',
                }}
              >
                {hunk.header}
              </div>

              {mode === 'unified' ? (
                <div>
                  {hunk.lines.map((line, lIdx) => (
                    <UnifiedDiffRow key={lIdx} line={line} />
                  ))}
                </div>
              ) : (
                <div className="divide-y divide-transparent">
                  {hunk.sideBySideRows.map((row, rIdx) => (
                    <div key={rIdx} className="grid grid-cols-2">
                      <SideCell line={row.left} side="left" />
                      <SideCell line={row.right} side="right" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function lineColors(line: DiffLineDto | null): { bg: string; gutter: string; text: string } {
  if (!line) {
    return { bg: 'var(--bg-surface)', gutter: 'var(--bg-surface)', text: 'var(--text-muted)' };
  }
  if (line.kind === 'add') {
    return {
      bg: 'var(--diff-add-bg)',
      gutter: 'var(--diff-add-gutter)',
      text: 'var(--diff-add-text)',
    };
  }
  if (line.kind === 'delete') {
    return {
      bg: 'var(--diff-del-bg)',
      gutter: 'var(--diff-del-gutter)',
      text: 'var(--diff-del-text)',
    };
  }
  return { bg: 'transparent', gutter: 'transparent', text: 'var(--text-primary)' };
}

function UnifiedDiffRow({ line }: { line: DiffLineDto }) {
  const colors = lineColors(line);
  const prefix = line.kind === 'add' ? '+' : line.kind === 'delete' ? '-' : ' ';

  return (
    <div className="flex" style={{ backgroundColor: colors.bg }}>
      <span
        className="w-10 shrink-0 select-none px-1.5 text-right text-[11px]"
        style={{ backgroundColor: colors.gutter, color: 'var(--text-muted)' }}
      >
        {line.oldLineNumber ?? ''}
      </span>
      <span
        className="w-10 shrink-0 select-none border-r px-1.5 text-right text-[11px]"
        style={{
          backgroundColor: colors.gutter,
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        {line.newLineNumber ?? ''}
      </span>
      <span className="w-5 shrink-0 select-none text-center" style={{ color: colors.text }}>
        {prefix}
      </span>
      <pre className="m-0 whitespace-pre pr-4" style={{ color: colors.text }}>
        {line.content}
      </pre>
    </div>
  );
}

function SideCell({ line, side }: { line: DiffLineDto | null; side: 'left' | 'right' }) {
  const colors = lineColors(line);
  const lineNumber = side === 'left' ? line?.oldLineNumber : line?.newLineNumber;

  return (
    <div
      className="flex min-w-0 overflow-x-auto border-r"
      style={{
        backgroundColor: colors.bg,
        borderColor: 'var(--border-subtle)',
      }}
    >
      <span
        className="w-10 shrink-0 select-none border-r px-1.5 text-right text-[11px]"
        style={{
          backgroundColor: colors.gutter,
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        {lineNumber ?? ''}
      </span>
      <pre className="m-0 whitespace-pre px-2" style={{ color: colors.text }}>
        {line ? line.content : ''}
      </pre>
    </div>
  );
}
