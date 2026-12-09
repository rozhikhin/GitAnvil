import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, GitPullRequest, RotateCcw, X } from 'lucide-react';
import type {
  InteractiveRebaseEntryDto,
  InteractiveRebasePlanDto,
  InteractiveRebasePlanItemInputDto,
  RebaseActionDto,
} from '@shared/ipc/schemas';

const REBASE_ACTIONS: readonly RebaseActionDto[] = [
  'pick',
  'reword',
  'edit',
  'squash',
  'fixup',
  'drop',
];

interface EditableEntry extends InteractiveRebaseEntryDto {
  newMessage: string;
}

interface InteractiveRebaseModalProps {
  isOpen: boolean;
  loading: boolean;
  plan: InteractiveRebasePlanDto | null;
  onExecute: (
    baseCommit: string | null,
    entries: InteractiveRebasePlanItemInputDto[],
  ) => Promise<boolean>;
  onClose: () => void;
}

function toEditableEntries(entries: readonly InteractiveRebaseEntryDto[]): EditableEntry[] {
  return entries.map((e) => ({
    ...e,
    newMessage: e.newMessage ?? (e.body.trim() ? `${e.subject}\n\n${e.body.trim()}` : e.subject),
  }));
}

function validateEditableEntries(entries: readonly EditableEntry[]): string | null {
  if (entries.length === 0) {
    return 'Interactive rebase plan must include at least one commit.';
  }

  let hasKeptCommit = false;
  for (const entry of entries) {
    if (entry.action === 'drop') continue;
    if ((entry.action === 'squash' || entry.action === 'fixup') && !hasKeptCommit) {
      return `Cannot ${entry.action} commit ${entry.shortHash} without a preceding kept commit.`;
    }
    if (entry.action === 'reword' && entry.newMessage.trim().length === 0) {
      return `Reword commit ${entry.shortHash} requires a non-empty commit message.`;
    }
    hasKeptCommit = true;
  }

  return null;
}

export function InteractiveRebaseModal({
  isOpen,
  loading,
  plan,
  onExecute,
  onClose,
}: InteractiveRebaseModalProps) {
  const [entries, setEntries] = useState<EditableEntry[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (plan) {
      setEntries(toEditableEntries(plan.entries));
    } else {
      setEntries([]);
    }
  }, [plan]);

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

  const validationError = useMemo(() => validateEditableEntries(entries), [entries]);

  if (!isOpen) return null;

  const moveEntry = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= entries.length) return;
    setEntries((prev) => {
      const next = [...prev];
      const current = next[index];
      const swapped = next[target];
      if (!current || !swapped) return prev;
      next[index] = swapped;
      next[target] = current;
      return next;
    });
  };

  const updateAction = (index: number, action: RebaseActionDto) => {
    setEntries((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        return {
          ...item,
          action,
          newMessage:
            action === 'squash' && item.action !== 'squash'
              ? ''
              : action === 'reword' && !item.newMessage.trim()
                ? item.subject
                : item.newMessage,
        };
      }),
    );
  };

  const updateMessage = (index: number, newMessage: string) => {
    setEntries((prev) => prev.map((item, idx) => (idx === index ? { ...item, newMessage } : item)));
  };

  const handleReset = () => {
    if (plan) {
      setEntries(toEditableEntries(plan.entries));
    }
  };

  const handleSubmit = async () => {
    if (!plan || validationError || submitting) return;
    setSubmitting(true);
    try {
      const payload: InteractiveRebasePlanItemInputDto[] = entries.map((e) => ({
        hash: e.hash,
        subject: e.subject,
        action: e.action,
        ...(e.action === 'reword' || (e.action === 'squash' && e.newMessage.trim().length > 0)
          ? { newMessage: e.newMessage }
          : {}),
      }));
      await onExecute(plan.baseCommit, payload);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Interactive Rebase"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border shadow-2xl"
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
            <GitPullRequest size={15} style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
              Interactive Rebase
            </h2>
            {plan && (
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {plan.branchName ?? 'HEAD'} onto{' '}
                <code className="font-mono-code">
                  {plan.baseCommit ? plan.baseCommit.slice(0, 7) : '--root'}
                </code>
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {plan && (
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1 rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <RotateCcw size={11} />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Close interactive rebase"
              onClick={onClose}
              className="rounded p-1 hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Info strip */}
        <div
          className="border-b px-4 py-1.5 text-[11px]"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--text-secondary)',
          }}
        >
          Commits replay top-to-bottom (oldest first). Use Reorder, Reword, Edit, Squash, Fixup, or
          Drop.
        </div>

        {/* Commit list */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {loading || !plan ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
              {loading ? 'Loading interactive rebase plan...' : 'No commits to display.'}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {entries.map((entry, idx) => {
                const isDrop = entry.action === 'drop';
                const showMessageEditor = entry.action === 'reword' || entry.action === 'squash';

                return (
                  <div
                    key={entry.hash}
                    className="rounded border p-2 text-xs"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: isDrop ? 'var(--bg-canvas)' : 'var(--bg-elevated)',
                      opacity: isDrop ? 0.6 : 1,
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label={`Move ${entry.shortHash} up`}
                          disabled={idx === 0}
                          onClick={() => moveEntry(idx, -1)}
                          className="rounded border p-1 hover:bg-[var(--bg-hover)] disabled:opacity-35"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <ArrowUp size={11} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${entry.shortHash} down`}
                          disabled={idx === entries.length - 1}
                          onClick={() => moveEntry(idx, 1)}
                          className="rounded border p-1 hover:bg-[var(--bg-hover)] disabled:opacity-35"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <ArrowDown size={11} />
                        </button>
                      </div>

                      <select
                        aria-label={`Action for ${entry.shortHash}`}
                        value={entry.action}
                        onChange={(e) => updateAction(idx, e.target.value as RebaseActionDto)}
                        className="rounded border px-2 py-1 text-xs font-medium outline-none"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-strong)',
                        }}
                      >
                        {REBASE_ACTIONS.map((act) => (
                          <option key={act} value={act}>
                            {act}
                          </option>
                        ))}
                      </select>

                      <span
                        className="font-mono-code text-[11px]"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {entry.shortHash}
                      </span>

                      <span
                        className={`min-w-0 flex-1 truncate font-medium ${isDrop ? 'line-through' : ''}`}
                        style={{ color: 'var(--text-strong)' }}
                      >
                        {entry.subject}
                      </span>

                      <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {entry.authorName}
                      </span>
                    </div>

                    {showMessageEditor && (
                      <div className="mt-2 pl-14">
                        <label
                          className="mb-1 block text-[10px] font-semibold uppercase"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {entry.action === 'reword'
                            ? 'New Commit Message (required)'
                            : 'Combined Squash Message (optional — leave blank for Git combined default)'}
                        </label>
                        <textarea
                          aria-label={`Message for ${entry.shortHash}`}
                          rows={2}
                          value={entry.newMessage}
                          onChange={(e) => updateMessage(idx, e.target.value)}
                          placeholder={
                            entry.action === 'squash'
                              ? 'Leave blank to use combined messages...'
                              : 'Enter commit message...'
                          }
                          className="w-full resize-y rounded border p-1.5 font-mono-code text-xs outline-none focus:border-[var(--accent)]"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-strong)',
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Validation warning */}
        {plan && validationError && (
          <div
            role="alert"
            className="flex items-center gap-2 border-t px-4 py-1.5 text-xs"
            style={{
              backgroundColor: 'var(--diff-del-bg)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--diff-del-text)',
            }}
          >
            <AlertTriangle size={13} />
            <span>{validationError}</span>
          </div>
        )}

        {/* Footer */}
        <div
          className="flex items-center justify-between border-t px-4 py-2.5 text-xs"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <span style={{ color: 'var(--text-secondary)' }}>
            {entries.length} commit(s) ({entries.filter((e) => e.action !== 'drop').length} kept)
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
            <button
              type="button"
              disabled={!plan || Boolean(validationError) || submitting}
              onClick={() => void handleSubmit()}
              className="rounded px-3 py-1 font-semibold disabled:cursor-not-allowed disabled:opacity-45"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              Start Interactive Rebase
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
