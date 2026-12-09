import { useState } from 'react';
import {
  AlertTriangle,
  FolderGit2,
  FolderOpen,
  GitBranch,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  BranchDto,
  SubmoduleInfoDto,
  SubmoduleStateDto,
  WorktreeInfoDto,
} from '@shared/ipc/schemas';

interface SubmodulesWorktreesPanelProps {
  repoPath: string;
  branches: BranchDto[];
  submodules: SubmoduleInfoDto[];
  worktrees: WorktreeInfoDto[];
  submodulesLoading: boolean;
  worktreesLoading: boolean;
  onRefresh: () => Promise<void>;
  onInitSubmodule: (path?: string) => Promise<boolean>;
  onUpdateSubmodule: (options?: {
    path?: string;
    init?: boolean;
    recursive?: boolean;
  }) => Promise<boolean>;
  onOpenSubmodule: (submodulePath: string) => Promise<void>;
  onAddWorktree: (input: {
    path: string;
    branch?: string;
    newBranch?: string;
    detach?: boolean;
  }) => Promise<boolean>;
  onRemoveWorktree: (
    worktreePath: string,
    force?: boolean,
  ) => Promise<{ ok: boolean; errorCode?: string; errorMessage?: string }>;
  onSwitchWorktree: (worktreePath: string) => Promise<void>;
  onBrowseDirectory: () => Promise<string | null>;
}

function joinSubmodulePath(repoPath: string, submoduleRelPath: string): string {
  const cleanRel = submoduleRelPath.replace(/^[/\\]+/, '');
  if (repoPath.startsWith('demo://')) {
    return `${repoPath.replace(/\/+$/, '')}/${cleanRel.replace(/\\/g, '/')}`;
  }
  const usesBackslash = repoPath.includes('\\') && !repoPath.includes('/');
  const sep = usesBackslash ? '\\' : '/';
  const base = repoPath.replace(/[\\/]+$/, '');
  const rel = cleanRel.replace(/[\\/]+/g, sep);
  return `${base}${sep}${rel}`;
}

function submoduleBadgeStyle(state: SubmoduleStateDto): {
  label: string;
  color: string;
  borderColor: string;
} {
  switch (state) {
    case 'uninitialized':
      return {
        label: 'Uninitialized',
        color: 'var(--text-secondary)',
        borderColor: 'var(--border-subtle)',
      };
    case 'modified':
      return {
        label: 'Modified',
        color: 'var(--status-modified)',
        borderColor: 'var(--status-modified)',
      };
    case 'conflict':
      return {
        label: 'Conflict',
        color: 'var(--status-conflicted)',
        borderColor: 'var(--status-conflicted)',
      };
    default:
      return {
        label: 'Clean',
        color: 'var(--status-added)',
        borderColor: 'var(--status-added)',
      };
  }
}

export function SubmodulesWorktreesPanel({
  repoPath,
  branches,
  submodules,
  worktrees,
  submodulesLoading,
  worktreesLoading,
  onRefresh,
  onInitSubmodule,
  onUpdateSubmodule,
  onOpenSubmodule,
  onAddWorktree,
  onRemoveWorktree,
  onSwitchWorktree,
  onBrowseDirectory,
}: SubmodulesWorktreesPanelProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [wtPath, setWtPath] = useState('');
  const [wtMode, setWtMode] = useState<'new-branch' | 'existing-branch' | 'detach'>('new-branch');
  const [newBranchName, setNewBranchName] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<string>(
    branches.find((b) => b.kind === 'local')?.name ?? 'main',
  );
  const [forceRemoveCandidate, setForceRemoveCandidate] = useState<WorktreeInfoDto | null>(null);
  const [busy, setBusy] = useState(false);

  const localAndRemoteBranches = branches;

  const handleBrowse = async () => {
    const picked = await onBrowseDirectory();
    if (picked) {
      setWtPath(picked);
    }
  };

  const handleCreateWorktree = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wtPath.trim()) return;
    setBusy(true);
    const created = await onAddWorktree({
      path: wtPath.trim(),
      ...(wtMode === 'new-branch'
        ? {
            newBranch: newBranchName.trim(),
            ...(selectedBranch.trim() ? { branch: selectedBranch.trim() } : {}),
          }
        : wtMode === 'detach'
          ? {
              detach: true,
              ...(selectedBranch.trim() ? { branch: selectedBranch.trim() } : {}),
            }
          : {
              ...(selectedBranch.trim() ? { branch: selectedBranch.trim() } : {}),
            }),
    });
    setBusy(false);
    if (created) {
      setShowAddForm(false);
      setWtPath('');
      setNewBranchName('');
    }
  };

  const handleRemove = async (wt: WorktreeInfoDto, force = false) => {
    setBusy(true);
    const res = await onRemoveWorktree(wt.path, force);
    setBusy(false);
    if (!res.ok && !force && res.errorCode === 'DIRTY_WORKING_TREE') {
      setForceRemoveCandidate(wt);
      return;
    }
    if (res.ok) {
      setForceRemoveCandidate(null);
    }
  };

  const sectionCardStyle = {
    backgroundColor: 'var(--bg-surface)',
    borderColor: 'var(--border-subtle)',
  };

  return (
    <div
      className="flex h-full w-full flex-col gap-4 overflow-auto p-4 text-xs"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
            Submodules &amp; Worktrees
          </h2>
          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Inspect nested submodules and linked working trees for {repoPath}.
          </p>
        </div>
        <button
          type="button"
          disabled={submodulesLoading || worktreesLoading || busy}
          onClick={() => void onRefresh()}
          className="inline-flex h-7 items-center gap-1.5 rounded border px-2.5 text-xs hover:bg-[var(--bg-hover)] disabled:opacity-50"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <RefreshCw size={12} />
          <span>Refresh All</span>
        </button>
      </div>

      {/* Submodules Section */}
      <section aria-label="Git Submodules" className="rounded border p-3" style={sectionCardStyle}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderGit2 size={15} style={{ color: 'var(--accent)' }} />
            <h3 className="text-xs font-semibold" style={{ color: 'var(--text-strong)' }}>
              Submodules ({submodules.length})
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={submodules.length === 0 || submodulesLoading || busy}
              onClick={() => void onInitSubmodule()}
              className="rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)] disabled:opacity-45"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Init All
            </button>
            <button
              type="button"
              disabled={submodules.length === 0 || submodulesLoading || busy}
              onClick={() => void onUpdateSubmodule({ init: true, recursive: true })}
              className="rounded px-2 py-1 text-[11px] font-medium disabled:opacity-45"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              Update (--init --recursive)
            </button>
          </div>
        </div>

        {submodulesLoading && submodules.length === 0 ? (
          <div className="py-4 text-center" style={{ color: 'var(--text-secondary)' }}>
            Loading submodules...
          </div>
        ) : submodules.length === 0 ? (
          <div className="py-3 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            No submodules configured in this repository.
          </div>
        ) : (
          <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {submodules.map((sub) => {
              const badge = submoduleBadgeStyle(sub.state);
              return (
                <li
                  key={sub.path}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="font-mono font-medium"
                        style={{ color: 'var(--text-strong)' }}
                      >
                        {sub.path}
                      </span>
                      <span
                        className="rounded border px-1.5 py-0.5 text-[10px] font-medium"
                        style={{ color: badge.color, borderColor: badge.borderColor }}
                      >
                        {badge.label}
                      </span>
                      <span
                        className="font-mono text-[11px]"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {sub.shortHash}
                        {sub.describe ? ` (${sub.describe})` : ''}
                      </span>
                    </div>
                    {sub.url && (
                      <div
                        className="mt-0.5 truncate text-[11px]"
                        style={{ color: 'var(--text-secondary)' }}
                        title={sub.url}
                      >
                        {sub.url}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {sub.state === 'uninitialized' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onInitSubmodule(sub.path)}
                        aria-label={`Init ${sub.path}`}
                        className="rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)] disabled:opacity-45"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        Init
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void onUpdateSubmodule({
                          path: sub.path,
                          init: sub.state === 'uninitialized',
                          recursive: false,
                        })
                      }
                      aria-label={`Update ${sub.path}`}
                      className="rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)] disabled:opacity-45"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      Update
                    </button>
                    <button
                      type="button"
                      disabled={busy || sub.state === 'uninitialized'}
                      onClick={() => void onOpenSubmodule(joinSubmodulePath(repoPath, sub.path))}
                      aria-label={`Open ${sub.path}`}
                      className="rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)] disabled:opacity-45"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      Open
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Worktrees Section */}
      <section aria-label="Git Worktrees" className="rounded border p-3" style={sectionCardStyle}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch size={15} style={{ color: 'var(--accent)' }} />
            <h3 className="text-xs font-semibold" style={{ color: 'var(--text-strong)' }}>
              Worktrees ({worktrees.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Plus size={12} />
            <span>Add Worktree</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={(e) => void handleCreateWorktree(e)}
            className="mb-3 space-y-2.5 rounded border p-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-52 flex-1">
                <label className="mb-1 block text-[11px] font-medium">Target Directory</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    aria-label="Worktree path"
                    placeholder="../gitanvil-wt-feature"
                    value={wtPath}
                    onChange={(e) => setWtPath(e.target.value)}
                    className="h-7 flex-1 rounded border px-2 font-mono text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-strong)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => void handleBrowse()}
                    className="inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] hover:bg-[var(--bg-hover)]"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <FolderOpen size={12} />
                    <span>Browse...</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium">Mode</label>
                <select
                  aria-label="Worktree checkout mode"
                  value={wtMode}
                  onChange={(e) =>
                    setWtMode(e.target.value as 'new-branch' | 'existing-branch' | 'detach')
                  }
                  className="h-7 rounded border px-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-strong)',
                  }}
                >
                  <option value="new-branch">New Branch (-b)</option>
                  <option value="existing-branch">Existing Branch</option>
                  <option value="detach">Detached HEAD (--detach)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              {wtMode === 'new-branch' && (
                <div className="min-w-44 flex-1">
                  <label className="mb-1 block text-[11px] font-medium">New Branch Name</label>
                  <input
                    type="text"
                    aria-label="New branch name"
                    placeholder="feat/worktree-topic"
                    value={newBranchName}
                    onChange={(e) => setNewBranchName(e.target.value)}
                    className="h-7 w-full rounded border px-2 text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-strong)',
                    }}
                  />
                </div>
              )}

              <div className="min-w-44 flex-1">
                <label className="mb-1 block text-[11px] font-medium">
                  {wtMode === 'new-branch' ? 'Base Branch / Ref' : 'Branch / Start Point'}
                </label>
                <select
                  aria-label="Base branch"
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  className="h-7 w-full rounded border px-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-strong)',
                  }}
                >
                  <option value="HEAD">HEAD</option>
                  {localAndRemoteBranches.map((b) => (
                    <option key={b.fullName} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  disabled={
                    busy || !wtPath.trim() || (wtMode === 'new-branch' && !newBranchName.trim())
                  }
                  className="h-7 rounded px-2.5 text-xs font-medium disabled:opacity-45"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                >
                  Create Worktree
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="h-7 rounded border px-2.5 text-xs hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </form>
        )}

        {forceRemoveCandidate && (
          <div
            role="alert"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--diff-del-bg)',
              borderColor: 'var(--status-deleted)',
              color: 'var(--diff-del-text)',
            }}
          >
            <span className="flex items-center gap-2">
              <AlertTriangle size={14} />
              <span>
                Worktree <strong>{forceRemoveCandidate.path}</strong> contains modified or untracked
                files.
              </span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRemove(forceRemoveCandidate, true)}
                className="rounded px-2 py-1 text-[11px] font-medium"
                style={{ backgroundColor: 'var(--status-deleted)', color: '#ffffff' }}
              >
                Force Remove (--force)
              </button>
              <button
                type="button"
                onClick={() => setForceRemoveCandidate(null)}
                className="rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {worktreesLoading && worktrees.length === 0 ? (
          <div className="py-4 text-center" style={{ color: 'var(--text-secondary)' }}>
            Loading worktrees...
          </div>
        ) : worktrees.length === 0 ? (
          <div className="py-3 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            No worktrees reported.
          </div>
        ) : (
          <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {worktrees.map((wt) => (
              <li
                key={wt.path}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold" style={{ color: 'var(--text-strong)' }}>
                      {wt.name}
                    </span>
                    {wt.isCurrent && (
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                      >
                        Current
                      </span>
                    )}
                    {wt.isMain && (
                      <span
                        className="rounded border px-1.5 py-0.5 text-[10px]"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        Main
                      </span>
                    )}
                    {wt.isDetached && (
                      <span
                        className="rounded border px-1.5 py-0.5 text-[10px]"
                        style={{
                          borderColor: 'var(--status-modified)',
                          color: 'var(--status-modified)',
                        }}
                      >
                        Detached
                      </span>
                    )}
                    {wt.isBare && (
                      <span
                        className="rounded border px-1.5 py-0.5 text-[10px]"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        Bare
                      </span>
                    )}
                    {wt.isLocked && (
                      <span
                        className="rounded border px-1.5 py-0.5 text-[10px]"
                        style={{
                          borderColor: 'var(--status-modified)',
                          color: 'var(--status-modified)',
                        }}
                        title={wt.lockReason ?? 'Locked'}
                      >
                        Locked
                      </span>
                    )}
                    {wt.isPrunable && (
                      <span
                        className="rounded border px-1.5 py-0.5 text-[10px]"
                        style={{
                          borderColor: 'var(--status-deleted)',
                          color: 'var(--status-deleted)',
                        }}
                        title={wt.prunableReason ?? 'Prunable'}
                      >
                        Prunable
                      </span>
                    )}
                    <span className="font-mono text-[11px]" style={{ color: 'var(--accent)' }}>
                      {wt.branch ?? (wt.isDetached ? 'HEAD detached' : 'bare')}
                    </span>
                    {wt.shortHash && (
                      <span
                        className="font-mono text-[11px]"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        @{wt.shortHash}
                      </span>
                    )}
                  </div>
                  <div
                    className="mt-0.5 truncate font-mono text-[11px]"
                    style={{ color: 'var(--text-secondary)' }}
                    title={wt.path}
                  >
                    {wt.path}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy || wt.isCurrent || wt.isBare}
                    onClick={() => void onSwitchWorktree(wt.path)}
                    aria-label={`Switch to ${wt.name}`}
                    className="rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    Switch
                  </button>
                  <button
                    type="button"
                    disabled={busy || wt.isMain || wt.isCurrent}
                    onClick={() => void handleRemove(wt, false)}
                    aria-label={`Remove ${wt.name}`}
                    className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--status-deleted)' }}
                  >
                    <Trash2 size={11} />
                    <span>Remove</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
