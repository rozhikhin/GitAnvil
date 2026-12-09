import {
  Check,
  Copy,
  FileCode2,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  GitPullRequestCreate,
  History,
  Plus,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CommitDetailsDto } from '@shared/ipc/schemas';
import { FilePathLabel } from '../../components/FilePathLabel';
import { StatusBadge } from '../../components/StatusBadge';

interface CommitDetailsPaneProps {
  details: CommitDetailsDto | null;
  selectedFilePath: string | null;
  onSelectFile: (filePath: string, commitHash: string) => void;
  onCheckoutCommit?: (commitHash: string) => void;
  onCreateBranchFromCommit?: (commitHash: string) => void;
  onCherryPickCommit?: (commitHash: string) => void;
  onInteractiveRebaseFromCommit?: (commitHash: string) => void;
  onOpenFileHistory?: (filePath: string) => void;
  onOpenFileBlame?: (filePath: string, commitHash?: string) => void;
}

export function CommitDetailsPane({
  details,
  selectedFilePath,
  onSelectFile,
  onCheckoutCommit,
  onCreateBranchFromCommit,
  onCherryPickCommit,
  onInteractiveRebaseFromCommit,
  onOpenFileHistory,
  onOpenFileBlame,
}: CommitDetailsPaneProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commitHash = details?.commit.hash ?? null;

  useEffect(() => {
    setCopied(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [commitHash]);

  if (!details) {
    return (
      <div
        className="flex h-full flex-col items-center justify-center gap-2 p-6 text-xs"
        style={{ color: 'var(--text-muted)' }}
      >
        <GitCommitHorizontal size={22} />
        <span>Select a commit to inspect its metadata and changed files</span>
      </div>
    );
  }

  const { commit, changedFiles } = details;

  const copyHash = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(commit.hash);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1500);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className="shrink-0 border-b p-3"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <h3
            className="text-sm font-semibold leading-snug"
            style={{ color: 'var(--text-strong)' }}
          >
            {commit.subject}
          </h3>
          <button
            type="button"
            onClick={copyHash}
            title="Copy full commit SHA"
            aria-label="Copy commit SHA"
            className="flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono-code text-[11px] hover:bg-[var(--bg-hover)]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            <span>{commit.shortHash}</span>
          </button>
        </div>

        {commit.body && (
          <p
            className="mt-2 whitespace-pre-wrap text-xs leading-relaxed"
            style={{ color: 'var(--text-primary)' }}
          >
            {commit.body}
          </p>
        )}

        <div
          className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span>
            {commit.authorName} &lt;{commit.authorEmail}&gt;
          </span>
          <span>{new Date(commit.authoredAt).toLocaleString()}</span>
        </div>

        <div
          className="mt-1.5 truncate font-mono-code text-[11px]"
          style={{ color: 'var(--text-muted)' }}
          title={commit.hash}
        >
          {commit.hash}
        </div>

        {commit.refs.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {commit.refs.map((ref) => (
              <span
                key={`detail-${ref.kind}-${ref.name}`}
                className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                style={{
                  backgroundColor:
                    ref.kind === 'head'
                      ? 'var(--accent)'
                      : ref.kind === 'tag'
                        ? 'var(--diff-hunk-bg)'
                        : 'var(--bg-elevated)',
                  color:
                    ref.kind === 'head'
                      ? '#ffffff'
                      : ref.kind === 'tag'
                        ? 'var(--diff-hunk-text)'
                        : 'var(--text-primary)',
                }}
              >
                {ref.name}
              </span>
            ))}
          </div>
        )}

        {(onCheckoutCommit ||
          onCreateBranchFromCommit ||
          onCherryPickCommit ||
          onInteractiveRebaseFromCommit) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {onCheckoutCommit && (
              <button
                type="button"
                aria-label="Checkout commit"
                onClick={() => onCheckoutCommit(commit.hash)}
                className="flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <GitBranch size={11} />
                <span>Checkout</span>
              </button>
            )}
            {onCreateBranchFromCommit && (
              <button
                type="button"
                aria-label="New branch here"
                onClick={() => onCreateBranchFromCommit(commit.hash)}
                className="flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <Plus size={11} />
                <span>New Branch</span>
              </button>
            )}
            {onCherryPickCommit && (
              <button
                type="button"
                aria-label="Cherry-pick commit"
                onClick={() => onCherryPickCommit(commit.hash)}
                className="flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <GitPullRequestCreate size={11} />
                <span>Cherry-Pick</span>
              </button>
            )}
            {onInteractiveRebaseFromCommit && (
              <button
                type="button"
                aria-label="Interactive rebase from commit"
                onClick={() => onInteractiveRebaseFromCommit(commit.hash)}
                className="flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <GitPullRequest size={11} />
                <span>Interactive Rebase...</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div
        className="border-b px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
      >
        Changed Files ({changedFiles.length})
      </div>

      <div className="flex-1 overflow-y-auto p-1.5">
        {changedFiles.length === 0 ? (
          <div className="px-3 py-4 text-xs" style={{ color: 'var(--text-muted)' }}>
            No file changes recorded
          </div>
        ) : (
          changedFiles.map((file) => {
            const active = selectedFilePath === file.path;
            return (
              <div
                key={file.path}
                className="group flex items-center gap-1 rounded px-2 py-1 hover:bg-[var(--bg-hover)]"
                style={{
                  backgroundColor: active ? 'var(--bg-selection)' : 'transparent',
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelectFile(file.path, commit.hash)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs"
                  style={{ color: 'var(--text-primary)' }}
                  title={file.path}
                >
                  <StatusBadge status={file.status} />
                  <FilePathLabel path={file.path} />
                </button>
                {onOpenFileHistory && (
                  <button
                    type="button"
                    aria-label={`History for ${file.path}`}
                    title="File History"
                    onClick={() => onOpenFileHistory(file.path)}
                    className="rounded p-1 opacity-75 hover:bg-[var(--bg-elevated)] hover:opacity-100"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <History size={11} />
                  </button>
                )}
                {onOpenFileBlame && file.status !== 'deleted' && (
                  <button
                    type="button"
                    aria-label={`Blame for ${file.path}`}
                    title="Annotate (Blame)"
                    onClick={() => onOpenFileBlame(file.path, commit.hash)}
                    className="rounded p-1 opacity-75 hover:bg-[var(--bg-elevated)] hover:opacity-100"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <FileCode2 size={11} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
