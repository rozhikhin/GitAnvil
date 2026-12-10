import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileWarning,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ActiveGitOperationDto,
  ConflictFileDetailsDto,
  ConflictResolutionModeDto,
  FileChangeDto,
} from '@shared/ipc/schemas';
import { FilePathLabel } from '../../components/FilePathLabel';
import { SplitHandle } from '../../components/SplitHandle';
import { MIN_PANE_SIZE_PX } from '../../components/paneSizing';
import {
  buildResolvedTextFromChoices,
  hasClientConflictMarkers,
  type UiBlockChoice,
} from './conflictResolutionUi';

interface MergeConflictResolverModalProps {
  isOpen: boolean;
  loading: boolean;
  activeOperation: ActiveGitOperationDto | null;
  conflictedFiles: readonly FileChangeDto[];
  selectedFilePath: string | null;
  details: ConflictFileDetailsDto | null;
  onSelectFile: (filePath: string) => void;
  onResolve: (input: {
    filePath: string;
    resolutionMode: ConflictResolutionModeDto;
    resolvedContent?: string;
  }) => Promise<boolean>;
  onContinueOperation: (operation: ActiveGitOperationDto) => Promise<boolean>;
  onClose: () => void;
}

export function MergeConflictResolverModal({
  isOpen,
  loading,
  activeOperation,
  conflictedFiles,
  selectedFilePath,
  details,
  onSelectFile,
  onResolve,
  onContinueOperation,
  onClose,
}: MergeConflictResolverModalProps) {
  const [blockChoices, setBlockChoices] = useState<Record<number, UiBlockChoice>>({});
  const [manualText, setManualText] = useState<string>('');
  const [isManualEdited, setIsManualEdited] = useState(false);
  const [showBase, setShowBase] = useState(false);
  const [saving, setSaving] = useState(false);
  const [colPcts, setColPcts] = useState<[number, number, number]>([33.33, 33.34, 33.33]);
  const columnsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setBlockChoices({});
    setIsManualEdited(false);
    setShowBase(false);
    if (details) {
      if (details.workingContent !== null) {
        setManualText(details.workingContent.replace(/\r\n/g, '\n'));
      } else {
        setManualText(buildResolvedTextFromChoices(details.segments, {}));
      }
    } else {
      setManualText('');
    }
  }, [details]);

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

  const conflictBlocks = useMemo(
    () => (details ? details.segments.filter((s) => s.kind === 'conflict') : []),
    [details],
  );

  const unresolvedBlocksCount = useMemo(
    () => conflictBlocks.filter((b) => blockChoices[b.id] === undefined).length,
    [conflictBlocks, blockChoices],
  );

  const resultHasMarkers = useMemo(() => hasClientConflictMarkers(manualText), [manualText]);

  if (!isOpen) return null;

  const applyChoice = (blockId: number, choice: UiBlockChoice) => {
    if (!details) return;
    const next = { ...blockChoices, [blockId]: choice };
    setBlockChoices(next);
    setIsManualEdited(false);
    setManualText(buildResolvedTextFromChoices(details.segments, next));
  };

  const applyAll = (choice: 'ours' | 'theirs') => {
    if (!details) return;
    const next: Record<number, UiBlockChoice> = {};
    for (const block of conflictBlocks) {
      next[block.id] = choice;
    }
    setBlockChoices(next);
    setIsManualEdited(false);
    setManualText(buildResolvedTextFromChoices(details.segments, next));
  };

  const resetChoices = () => {
    if (!details) return;
    setBlockChoices({});
    setIsManualEdited(false);
    setManualText(
      details.workingContent !== null
        ? details.workingContent.replace(/\r\n/g, '\n')
        : buildResolvedTextFromChoices(details.segments, {}),
    );
  };

  const handleSaveContent = async () => {
    if (!details || resultHasMarkers || saving) return;
    setSaving(true);
    try {
      await onResolve({
        filePath: details.filePath,
        resolutionMode: 'content',
        resolvedContent: manualText,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickResolution = async (mode: 'ours' | 'theirs' | 'delete') => {
    if (!details || saving) return;
    setSaving(true);
    try {
      await onResolve({
        filePath: details.filePath,
        resolutionMode: mode,
      });
    } finally {
      setSaving(false);
    }
  };

  const allResolvedReadyToContinue = conflictedFiles.length === 0 && activeOperation !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Merge Conflict Resolver"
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
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} style={{ color: 'var(--status-conflicted)' }} />
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
              3-Way Merge Conflict Resolver
            </h2>
            <span
              className="rounded px-1.5 py-0.5 text-[11px]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                color:
                  conflictedFiles.length === 0 ? 'var(--status-added)' : 'var(--status-conflicted)',
              }}
            >
              {conflictedFiles.length} conflicted file(s) remaining
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {details && details.kind === 'content' && !details.isBinary && (
              <>
                <button
                  type="button"
                  onClick={() => applyAll('ours')}
                  className="rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  Accept All Yours
                </button>
                <button
                  type="button"
                  onClick={() => applyAll('theirs')}
                  className="rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  Accept All Theirs
                </button>
                <button
                  type="button"
                  onClick={resetChoices}
                  className="flex items-center gap-1 rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <RotateCcw size={11} />
                  <span>Reset</span>
                </button>
                {details.baseContent !== null && (
                  <button
                    type="button"
                    aria-pressed={showBase}
                    onClick={() => setShowBase((prev) => !prev)}
                    className="rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)]"
                    style={{
                      borderColor: showBase ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor: showBase ? 'var(--bg-selection)' : 'transparent',
                    }}
                  >
                    Show Base
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              aria-label="Close conflict resolver"
              onClick={onClose}
              className="rounded p-1 hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Conflicted Files Strip */}
        {conflictedFiles.length > 0 && (
          <div
            className="flex items-center gap-1.5 overflow-x-auto border-b px-4 py-1.5 text-xs"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
          >
            {conflictedFiles.map((file) => {
              const active = file.path === selectedFilePath;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => onSelectFile(file.path)}
                  className="flex shrink-0 items-center gap-1.5 rounded border px-2 py-1 text-left text-[11px]"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    backgroundColor: active ? 'var(--bg-selection)' : 'var(--bg-surface)',
                    color: active ? 'var(--text-strong)' : 'var(--text-primary)',
                  }}
                >
                  <FilePathLabel path={file.path} />
                </button>
              );
            })}
          </div>
        )}

        {/* Main Content */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {allResolvedReadyToContinue ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <CheckCircle2 size={36} style={{ color: 'var(--status-added)' }} />
              <div className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
                All conflicts are resolved!
              </div>
              <p className="max-w-md text-xs" style={{ color: 'var(--text-secondary)' }}>
                Every conflicted file has been staged. You can now continue the active{' '}
                {activeOperation} operation.
              </p>
              <button
                type="button"
                onClick={() => void onContinueOperation(activeOperation)}
                className="rounded px-4 py-1.5 text-xs font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                Continue {activeOperation}
              </button>
            </div>
          ) : loading || !details ? (
            <div
              className="flex flex-1 items-center justify-center text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              {loading
                ? 'Loading 3-way conflict stages...'
                : 'Select a conflicted file to resolve.'}
            </div>
          ) : details.isBinary || details.kind !== 'content' ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
              <FileWarning size={34} style={{ color: 'var(--status-conflicted)' }} />
              <div className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
                {details.isBinary
                  ? `Binary Conflict: ${details.filePath}`
                  : `Tree / Modify-Delete Conflict (${details.kind}): ${details.filePath}`}
              </div>
              <p className="max-w-lg text-xs" style={{ color: 'var(--text-secondary)' }}>
                {details.isBinary
                  ? 'Binary files cannot be merged line-by-line. Choose which version to keep in the working tree and index.'
                  : details.kind === 'deleted-by-them'
                    ? `${details.theirsLabel} deleted this file while ${details.oursLabel} modified it.`
                    : details.kind === 'deleted-by-us'
                      ? `${details.oursLabel} deleted this file while ${details.theirsLabel} modified it.`
                      : 'Both sides deleted this file.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleQuickResolution('ours')}
                  className="rounded border px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)]"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--conflict-ours-bg)',
                  }}
                >
                  Keep Yours ({details.oursLabel})
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleQuickResolution('theirs')}
                  className="rounded border px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)]"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--conflict-theirs-bg)',
                  }}
                >
                  Keep Theirs ({details.theirsLabel})
                </button>
                {!details.isBinary && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleQuickResolution('delete')}
                    className="flex items-center gap-1 rounded px-3 py-1.5 text-xs font-medium"
                    style={{ backgroundColor: 'var(--status-deleted)', color: '#ffffff' }}
                  >
                    <Trash2 size={12} />
                    <span>Delete File</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {showBase && details.baseContent !== null && (
                <div
                  className="max-h-36 shrink-0 overflow-auto border-b p-2"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--conflict-base-bg)',
                  }}
                >
                  <div
                    className="mb-1 text-[10px] font-semibold uppercase"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Common Ancestor Base (:1:)
                  </div>
                  <pre className="whitespace-pre font-mono-code text-[11px]">
                    {details.baseContent}
                  </pre>
                </div>
              )}

              {/* Resizable 3-Column Conflict Resolver (50px min per column) */}
              <div ref={columnsRef} className="flex min-h-0 flex-1 overflow-hidden">
                {/* Left Column: Yours */}
                <div
                  className="flex min-w-[50px] shrink-0 flex-col overflow-hidden"
                  style={{ width: `calc(${colPcts[0]}% - 3px)` }}
                >
                  <div
                    className="shrink-0 truncate border-b px-3 py-1.5 text-[11px] font-semibold"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    Yours — {details.oursLabel}
                  </div>
                  <div
                    aria-label="Yours pane"
                    className="min-h-0 flex-1 overflow-auto p-2 font-mono-code text-xs"
                  >
                    {details.segments.map((seg, idx) =>
                      seg.kind === 'common' ? (
                        <pre
                          key={`ours-common-${idx}`}
                          className="whitespace-pre py-0.5 text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {seg.lines.join('\n')}
                        </pre>
                      ) : (
                        <div
                          key={`ours-conflict-${seg.id}`}
                          className="my-1.5 rounded border p-1.5"
                          style={{
                            backgroundColor: 'var(--conflict-ours-bg)',
                            borderColor:
                              blockChoices[seg.id] === 'ours'
                                ? 'var(--accent)'
                                : 'var(--conflict-marker-border)',
                          }}
                        >
                          <div className="mb-1 flex items-center justify-between gap-1 font-sans text-[10px]">
                            <span className="font-semibold">Block #{seg.id + 1} (Yours)</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => applyChoice(seg.id, 'ours')}
                                className="rounded px-1.5 py-0.5 font-medium"
                                style={{
                                  backgroundColor: 'var(--accent)',
                                  color: 'var(--accent-text)',
                                }}
                              >
                                Accept Yours
                              </button>
                              <button
                                type="button"
                                onClick={() => applyChoice(seg.id, 'both-ours-first')}
                                className="rounded border px-1.5 py-0.5 hover:bg-[var(--bg-hover)]"
                                style={{ borderColor: 'var(--border-subtle)' }}
                              >
                                Accept Both
                              </button>
                            </div>
                          </div>
                          <pre className="whitespace-pre text-[11px]">{seg.oursLines.join('\n')}</pre>
                        </div>
                      ),
                    )}
                  </div>
                </div>

                <SplitHandle
                  orientation="vertical"
                  label="Resize Yours and Result panes"
                  onDragDelta={(dx) => {
                    const totalW = columnsRef.current?.clientWidth || 1000;
                    const deltaPct = (dx / totalW) * 100;
                    const minPct = Math.min(30, (MIN_PANE_SIZE_PX / totalW) * 100);
                    setColPcts(([y, r, t]) => {
                      const pairSum = y + r;
                      const nextY = Math.max(minPct, Math.min(pairSum - minPct, y + deltaPct));
                      return [nextY, pairSum - nextY, t];
                    });
                  }}
                />

                {/* Center Column: Result */}
                <div
                  className="flex min-w-[50px] shrink-0 flex-col overflow-hidden"
                  style={{ width: `calc(${colPcts[1]}% - 2px)` }}
                >
                  <div
                    className="flex shrink-0 items-center justify-between gap-1 truncate border-b px-3 py-1.5 text-[11px] font-semibold"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <span>Result {isManualEdited ? '(Edited)' : ''}</span>
                    <span
                      className="text-[10px] font-normal"
                      style={{
                        color:
                          resultHasMarkers || unresolvedBlocksCount > 0
                            ? 'var(--status-conflicted)'
                            : 'var(--status-added)',
                      }}
                    >
                      {resultHasMarkers
                        ? `${unresolvedBlocksCount} unresolved`
                        : 'Ready to mark resolved'}
                    </span>
                  </div>
                  <div aria-label="Result pane" className="flex min-h-0 flex-1 flex-col p-2">
                    {resultHasMarkers && (
                      <div
                        className="mb-1.5 flex items-center gap-1.5 rounded border px-2 py-1 text-[11px]"
                        style={{
                          backgroundColor: 'var(--diff-del-bg)',
                          borderColor: 'var(--status-conflicted)',
                          color: 'var(--diff-del-text)',
                        }}
                      >
                        <AlertTriangle size={12} />
                        <span>Unresolved conflict markers remain in Result.</span>
                      </div>
                    )}
                    <textarea
                      aria-label="Resolved file content"
                      value={manualText}
                      onChange={(e) => {
                        setIsManualEdited(true);
                        setManualText(e.target.value);
                      }}
                      spellCheck={false}
                      className="min-h-0 flex-1 w-full resize-none rounded border p-2 font-mono-code text-xs outline-none focus:border-[var(--accent)]"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-strong)',
                      }}
                    />
                  </div>
                </div>

                <SplitHandle
                  orientation="vertical"
                  label="Resize Result and Theirs panes"
                  onDragDelta={(dx) => {
                    const totalW = columnsRef.current?.clientWidth || 1000;
                    const deltaPct = (dx / totalW) * 100;
                    const minPct = Math.min(30, (MIN_PANE_SIZE_PX / totalW) * 100);
                    setColPcts(([y, r, t]) => {
                      const pairSum = r + t;
                      const nextR = Math.max(minPct, Math.min(pairSum - minPct, r + deltaPct));
                      return [y, nextR, pairSum - nextR];
                    });
                  }}
                />

                {/* Right Column: Theirs */}
                <div className="flex min-w-[50px] flex-1 flex-col overflow-hidden">
                  <div
                    className="shrink-0 truncate border-b px-3 py-1.5 text-[11px] font-semibold"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    Theirs — {details.theirsLabel}
                  </div>
                  <div
                    aria-label="Theirs pane"
                    className="min-h-0 flex-1 overflow-auto p-2 font-mono-code text-xs"
                  >
                    {details.segments.map((seg, idx) =>
                      seg.kind === 'common' ? (
                        <pre
                          key={`theirs-common-${idx}`}
                          className="whitespace-pre py-0.5 text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {seg.lines.join('\n')}
                        </pre>
                      ) : (
                        <div
                          key={`theirs-conflict-${seg.id}`}
                          className="my-1.5 rounded border p-1.5"
                          style={{
                            backgroundColor: 'var(--conflict-theirs-bg)',
                            borderColor:
                              blockChoices[seg.id] === 'theirs'
                                ? 'var(--status-added)'
                                : 'var(--conflict-marker-border)',
                          }}
                        >
                          <div className="mb-1 flex items-center justify-between gap-1 font-sans text-[10px]">
                            <span className="font-semibold">Block #{seg.id + 1} (Theirs)</span>
                            <button
                              type="button"
                              onClick={() => applyChoice(seg.id, 'theirs')}
                              className="rounded px-1.5 py-0.5 font-medium"
                              style={{
                                backgroundColor: 'var(--status-added)',
                                color: '#ffffff',
                              }}
                            >
                              Accept Theirs
                            </button>
                          </div>
                          <pre className="whitespace-pre text-[11px]">
                            {seg.theirsLines.join('\n')}
                          </pre>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between border-t px-4 py-2.5 text-xs"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <span style={{ color: 'var(--text-secondary)' }}>
            {details ? `File: ${details.filePath} (${details.eol === '\r\n' ? 'CRLF' : 'LF'})` : ''}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border px-3 py-1 hover:bg-[var(--bg-hover)]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Cancel
            </button>
            {details && details.kind === 'content' && !details.isBinary && (
              <button
                type="button"
                disabled={saving || resultHasMarkers}
                onClick={() => void handleSaveContent()}
                className="flex items-center gap-1.5 rounded px-3 py-1 font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                <Check size={13} />
                <span>Save &amp; Mark Resolved</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
