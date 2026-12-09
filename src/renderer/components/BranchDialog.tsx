import { useEffect, useState } from 'react';
import { AlertTriangle, GitBranch, Trash2, X } from 'lucide-react';
import type { AppErrorCode } from '@shared/kernel/errors';

interface CreateBranchDialogProps {
  isOpen: boolean;
  defaultStartPoint?: string;
  onClose: () => void;
  onCreate: (name: string, options: { startPoint?: string; checkout: boolean }) => Promise<boolean>;
}

export function CreateBranchDialog({
  isOpen,
  defaultStartPoint,
  onClose,
  onCreate,
}: CreateBranchDialogProps) {
  const [name, setName] = useState('');
  const [startPoint, setStartPoint] = useState(defaultStartPoint ?? '');
  const [checkout, setCheckout] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setStartPoint(defaultStartPoint ?? '');
      setCheckout(true);
      setSubmitting(false);
    }
  }, [isOpen, defaultStartPoint]);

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

  if (!isOpen) return null;

  const trimmedName = name.trim();
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedName || submitting) return;
    setSubmitting(true);
    const trimmedStart = startPoint.trim();
    const ok = await onCreate(trimmedName, {
      ...(trimmedStart ? { startPoint: trimmedStart } : {}),
      checkout,
    });
    setSubmitting(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create New Branch"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span
            className="flex items-center gap-2 text-sm font-semibold"
            style={{ color: 'var(--text-strong)' }}
          >
            <GitBranch size={15} style={{ color: 'var(--accent)' }} />
            New Branch
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded p-1 hover:bg-[var(--bg-hover)]"
          >
            <X size={14} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 p-4 text-xs">
          <div>
            <label
              htmlFor="new-branch-name"
              className="mb-1 block font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              Branch name
            </label>
            <input
              id="new-branch-name"
              aria-label="Branch name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="feature/my-branch"
              className="w-full rounded border px-2.5 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-strong)',
              }}
            />
          </div>

          <div>
            <label
              htmlFor="new-branch-start"
              className="mb-1 block font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              Start point (optional, defaults to HEAD)
            </label>
            <input
              id="new-branch-start"
              aria-label="Start point"
              value={startPoint}
              onChange={(e) => setStartPoint(e.target.value)}
              placeholder="HEAD"
              className="w-full rounded border px-2.5 py-1.5 font-mono-code text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 select-none">
            <input
              type="checkbox"
              checked={checkout}
              onChange={(e) => setCheckout(e.target.checked)}
            />
            <span>Checkout branch after creation</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!trimmedName || submitting}
              className="rounded px-3 py-1.5 text-xs font-medium disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              Create Branch
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteBranchDialogProps {
  branchName: string | null;
  onClose: () => void;
  onDelete: (
    name: string,
    force: boolean,
  ) => Promise<{ ok: boolean; errorCode?: AppErrorCode; errorMessage?: string }>;
}

export function DeleteBranchDialog({ branchName, onClose, onDelete }: DeleteBranchDialogProps) {
  const [notMergedWarning, setNotMergedWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setNotMergedWarning(null);
    setSubmitting(false);
  }, [branchName]);

  useEffect(() => {
    if (!branchName) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [branchName, onClose]);

  if (!branchName) return null;

  const handleDelete = async (force: boolean) => {
    if (submitting) return;
    setSubmitting(true);
    const result = await onDelete(branchName, force);
    setSubmitting(false);
    if (result.ok) {
      onClose();
      return;
    }
    if (result.errorCode === 'BRANCH_NOT_MERGED') {
      setNotMergedWarning(
        result.errorMessage ?? `Branch '${branchName}' is not fully merged into HEAD.`,
      );
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Delete Branch"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span
            className="flex items-center gap-2 text-sm font-semibold"
            style={{ color: 'var(--text-strong)' }}
          >
            <Trash2 size={15} style={{ color: 'var(--status-deleted)' }} />
            Delete Branch
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded p-1 hover:bg-[var(--bg-hover)]"
          >
            <X size={14} />
          </button>
        </div>

        <div className="space-y-3 p-4 text-xs">
          <p>
            Delete local branch <strong className="font-mono-code">{branchName}</strong>?
          </p>

          {notMergedWarning && (
            <div
              className="flex items-start gap-2 rounded border p-2.5"
              style={{
                backgroundColor: 'var(--diff-del-bg)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--diff-del-text)',
              }}
            >
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>
                {notMergedWarning} You can force-delete it (`git branch -D`) if you want to discard
                unmerged commits.
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
            {notMergedWarning ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDelete(true)}
                className="rounded px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                style={{ backgroundColor: 'var(--status-deleted)', color: '#ffffff' }}
              >
                Force Delete (-D)
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDelete(false)}
                className="rounded px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                style={{ backgroundColor: 'var(--status-deleted)', color: '#ffffff' }}
              >
                Delete Branch
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
