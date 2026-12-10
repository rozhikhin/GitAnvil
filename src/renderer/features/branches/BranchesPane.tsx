import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  FolderGit2,
  GitBranch,
  GitMerge,
  GitPullRequest,
  MoreHorizontal,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { BranchDto, RepositoryInfoDto, TagDto } from '@shared/ipc/schemas';
import { MIN_PANE_SIZE_PX } from '../../components/paneSizing';

interface BranchesPaneProps {
  repository?: RepositoryInfoDto | null;
  branches: BranchDto[];
  tags: TagDto[];
  activeFilterBranch?: string;
  width?: number;
  onSelectBranch: (branchName: string | undefined) => void;
  onSelectTag?: (tag: TagDto) => void;
  onOpenNewBranch?: (startPoint?: string) => void;
  onCheckoutBranch?: (branch: BranchDto) => void;
  onMergeBranch?: (branch: BranchDto) => void;
  onRebaseBranch?: (branch: BranchDto) => void;
  onInteractiveRebaseBranch?: (branch: BranchDto) => void;
  onRequestDeleteBranch?: (branch: BranchDto) => void;
}

export function BranchesPane({
  repository,
  branches,
  tags,
  activeFilterBranch,
  width = 240,
  onSelectBranch,
  onSelectTag,
  onOpenNewBranch,
  onCheckoutBranch,
  onMergeBranch,
  onRebaseBranch,
  onInteractiveRebaseBranch,
  onRequestDeleteBranch,
}: BranchesPaneProps) {
  const [filterText, setFilterText] = useState('');
  const [menuBranchFullName, setMenuBranchFullName] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState({
    local: true,
    remote: true,
    tags: true,
  });

  useEffect(() => {
    if (!menuBranchFullName) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuBranchFullName(null);
      }
    };
    const onWindowClick = () => setMenuBranchFullName(null);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('click', onWindowClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('click', onWindowClick);
    };
  }, [menuBranchFullName]);

  const q = filterText.trim().toLowerCase();
  const localBranches = useMemo(
    () => branches.filter((b) => b.kind === 'local' && (!q || b.name.toLowerCase().includes(q))),
    [branches, q],
  );
  const remoteBranches = useMemo(
    () => branches.filter((b) => b.kind === 'remote' && (!q || b.name.toLowerCase().includes(q))),
    [branches, q],
  );
  const filteredTags = useMemo(
    () => tags.filter((t) => !q || t.name.toLowerCase().includes(q)),
    [tags, q],
  );

  const toggle = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <aside
      aria-label="Branches Tree"
      className="flex shrink-0 flex-col overflow-hidden border-r"
      style={{
        width,
        minWidth: MIN_PANE_SIZE_PX,
        maxWidth: 'calc(100% - 102px)',
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div
        className="flex items-center justify-between border-b px-2.5 py-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span
          className="text-xs font-semibold uppercase tracking-wide"
          style={{ color: 'var(--text-secondary)' }}
        >
          Branches
        </span>
        <div className="flex items-center gap-1">
          {activeFilterBranch && (
            <button
              type="button"
              onClick={() => onSelectBranch(undefined)}
              className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--accent)' }}
            >
              <X size={11} />
              <span>All</span>
            </button>
          )}
          {onOpenNewBranch && (
            <button
              type="button"
              aria-label="New branch"
              title="Create new branch"
              onClick={() => onOpenNewBranch(undefined)}
              className="flex h-5 w-5 items-center justify-center rounded hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Plus size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="border-b p-2" style={{ borderColor: 'var(--border-subtle)' }}>
        <div
          className="flex items-center gap-1.5 rounded border px-2 py-1"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <Search size={12} style={{ color: 'var(--text-muted)' }} />
          <input
            aria-label="Filter branches"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter branches & tags..."
            className="w-full bg-transparent text-xs outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 text-xs">
        {repository &&
          (!q ||
            'head'.includes(q) ||
            (repository.currentBranch ?? 'detached').toLowerCase().includes(q)) && (
            <div className="mb-1">
              <div
                className="px-1 py-1 text-[11px] font-semibold uppercase tracking-wide"
                style={{ color: 'var(--text-secondary)' }}
              >
                HEAD
              </div>
              <button
                type="button"
                onClick={() => onSelectBranch(activeFilterBranch === 'HEAD' ? undefined : 'HEAD')}
                className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left transition-colors hover:bg-[var(--bg-hover)]"
                style={{
                  backgroundColor:
                    activeFilterBranch === 'HEAD' ? 'var(--bg-selection)' : 'transparent',
                  color: 'var(--text-strong)',
                }}
              >
                <Crosshair size={12} style={{ color: 'var(--accent)' }} />
                <span className="truncate font-semibold">
                  {repository.isDetachedHead
                    ? `HEAD (DETACHED ${repository.headCommitHash?.slice(0, 7) ?? ''})`
                    : `HEAD -> ${repository.currentBranch ?? 'unborn'}`}
                </span>
              </button>
            </div>
          )}

        <SectionHeader
          title={`Local (${localBranches.length})`}
          open={openSections.local}
          onClick={() => toggle('local')}
        />
        {openSections.local &&
          localBranches.map((branch) => (
            <BranchItemRow
              key={branch.fullName}
              branch={branch}
              selected={activeFilterBranch === branch.name}
              headLabel={repository?.currentBranch ?? 'HEAD'}
              menuOpen={menuBranchFullName === branch.fullName}
              onToggleMenu={() =>
                setMenuBranchFullName(
                  menuBranchFullName === branch.fullName ? null : branch.fullName,
                )
              }
              onCloseMenu={() => setMenuBranchFullName(null)}
              onSelect={() =>
                onSelectBranch(activeFilterBranch === branch.name ? undefined : branch.name)
              }
              onCheckout={onCheckoutBranch}
              onNewBranchFrom={onOpenNewBranch}
              onMerge={onMergeBranch}
              onRebase={onRebaseBranch}
              onInteractiveRebase={onInteractiveRebaseBranch}
              onDelete={onRequestDeleteBranch}
            />
          ))}

        <SectionHeader
          title={`Remote (${remoteBranches.length})`}
          open={openSections.remote}
          onClick={() => toggle('remote')}
        />
        {openSections.remote &&
          remoteBranches.map((branch) => (
            <BranchItemRow
              key={branch.fullName}
              branch={branch}
              selected={activeFilterBranch === branch.name}
              headLabel={repository?.currentBranch ?? 'HEAD'}
              menuOpen={menuBranchFullName === branch.fullName}
              onToggleMenu={() =>
                setMenuBranchFullName(
                  menuBranchFullName === branch.fullName ? null : branch.fullName,
                )
              }
              onCloseMenu={() => setMenuBranchFullName(null)}
              onSelect={() =>
                onSelectBranch(activeFilterBranch === branch.name ? undefined : branch.name)
              }
              onCheckout={onCheckoutBranch}
              onNewBranchFrom={onOpenNewBranch}
              onMerge={onMergeBranch}
            />
          ))}

        <SectionHeader
          title={`Tags (${filteredTags.length})`}
          open={openSections.tags}
          onClick={() => toggle('tags')}
        />
        {openSections.tags &&
          filteredTags.map((tag) => (
            <button
              key={tag.name}
              type="button"
              onClick={() => onSelectTag?.(tag)}
              className="flex w-full items-center justify-between rounded px-2 py-1 text-left transition-colors hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <Tag size={12} className="shrink-0" style={{ color: 'var(--status-untracked)' }} />
                <span className="truncate">{tag.name}</span>
              </span>
              <span
                className="font-mono-code shrink-0 text-[10px]"
                style={{ color: 'var(--text-muted)' }}
              >
                {tag.targetHash.slice(0, 7)}
              </span>
            </button>
          ))}
      </div>
    </aside>
  );
}

function BranchItemRow({
  branch,
  selected,
  headLabel,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onSelect,
  onCheckout,
  onNewBranchFrom,
  onMerge,
  onRebase,
  onInteractiveRebase,
  onDelete,
}: {
  branch: BranchDto;
  selected: boolean;
  headLabel: string;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onSelect: () => void;
  onCheckout?: ((branch: BranchDto) => void) | undefined;
  onNewBranchFrom?: ((startPoint?: string) => void) | undefined;
  onMerge?: ((branch: BranchDto) => void) | undefined;
  onRebase?: ((branch: BranchDto) => void) | undefined;
  onInteractiveRebase?: ((branch: BranchDto) => void) | undefined;
  onDelete?: ((branch: BranchDto) => void) | undefined;
}) {
  const hasActions = Boolean(
    onCheckout || onNewBranchFrom || onMerge || onRebase || onInteractiveRebase || onDelete,
  );
  const isLocal = branch.kind === 'local';

  return (
    <div
      className="group relative flex items-center"
      onContextMenu={(e) => {
        if (!hasActions) return;
        e.preventDefault();
        onToggleMenu();
      }}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center justify-between rounded px-2 py-1 text-left transition-colors hover:bg-[var(--bg-hover)]"
        style={{
          backgroundColor: selected ? 'var(--bg-selection)' : 'transparent',
          color: isLocal && branch.isHead ? 'var(--text-strong)' : 'var(--text-primary)',
        }}
      >
        <span className="flex items-center gap-1.5 truncate">
          {isLocal ? (
            <GitBranch
              size={12}
              style={{ color: branch.isHead ? 'var(--accent)' : 'var(--text-secondary)' }}
            />
          ) : (
            <FolderGit2 size={12} style={{ color: 'var(--text-secondary)' }} />
          )}
          <span className={isLocal && branch.isHead ? 'truncate font-semibold' : 'truncate'}>
            {branch.name}
          </span>
        </span>
        {isLocal && (branch.ahead > 0 || branch.behind > 0) && (
          <span className="ml-1 shrink-0 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
            {branch.ahead > 0 ? `+${branch.ahead}` : ''}
            {branch.behind > 0 ? ` -${branch.behind}` : ''}
          </span>
        )}
      </button>
      {hasActions && (
        <button
          type="button"
          aria-label={`Actions for ${branch.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleMenu();
          }}
          className="ml-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded opacity-70 hover:bg-[var(--bg-hover)] hover:opacity-100"
          style={{ color: 'var(--text-secondary)' }}
        >
          <MoreHorizontal size={12} />
        </button>
      )}
      {menuOpen && (
        <BranchActionMenu
          branch={branch}
          headLabel={headLabel}
          onClose={onCloseMenu}
          onCheckout={onCheckout}
          onNewBranchFrom={onNewBranchFrom}
          onMerge={onMerge}
          onRebase={onRebase}
          onInteractiveRebase={onInteractiveRebase}
          onDelete={onDelete}
        />
      )}
    </div>
  );
}

function SectionHeader({
  title,
  open,
  onClick,
}: {
  title: string;
  open: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      className="mt-1.5 flex w-full items-center gap-1 rounded px-1 py-1 text-[11px] font-semibold uppercase tracking-wide hover:bg-[var(--bg-hover)]"
      style={{ color: 'var(--text-secondary)' }}
    >
      {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
      <span>{title}</span>
    </button>
  );
}

function BranchActionMenu({
  branch,
  headLabel,
  onClose,
  onCheckout,
  onNewBranchFrom,
  onMerge,
  onRebase,
  onInteractiveRebase,
  onDelete,
}: {
  branch: BranchDto;
  headLabel: string;
  onClose: () => void;
  onCheckout?: (branch: BranchDto) => void;
  onNewBranchFrom?: (startPoint?: string) => void;
  onMerge?: (branch: BranchDto) => void;
  onRebase?: (branch: BranchDto) => void;
  onInteractiveRebase?: (branch: BranchDto) => void;
  onDelete?: (branch: BranchDto) => void;
}) {
  return (
    <div
      role="menu"
      aria-label={`Branch actions for ${branch.name}`}
      onClick={(e) => e.stopPropagation()}
      className="absolute top-full right-1 z-30 mt-0.5 min-w-44 rounded border p-1 shadow-xl"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-primary)',
      }}
    >
      {!branch.isHead && onCheckout && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onCheckout(branch);
            onClose();
          }}
          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[var(--bg-hover)]"
        >
          <GitBranch size={12} />
          <span>{branch.kind === 'remote' ? 'Checkout (track)' : 'Checkout'}</span>
        </button>
      )}
      {onNewBranchFrom && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onNewBranchFrom(branch.name);
            onClose();
          }}
          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[var(--bg-hover)]"
        >
          <Plus size={12} />
          <span>New Branch from...</span>
        </button>
      )}
      {!branch.isHead && onMerge && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onMerge(branch);
            onClose();
          }}
          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[var(--bg-hover)]"
        >
          <GitMerge size={12} />
          <span>Merge into {headLabel}</span>
        </button>
      )}
      {branch.kind === 'local' && !branch.isHead && onRebase && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onRebase(branch);
            onClose();
          }}
          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[var(--bg-hover)]"
        >
          <GitPullRequest size={12} />
          <span>
            Rebase {headLabel} onto {branch.name}
          </span>
        </button>
      )}
      {branch.kind === 'local' && !branch.isHead && onInteractiveRebase && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onInteractiveRebase(branch);
            onClose();
          }}
          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[var(--bg-hover)]"
        >
          <GitPullRequest size={12} />
          <span>Interactive Rebase onto {branch.name}...</span>
        </button>
      )}
      {branch.kind === 'local' && !branch.isHead && onDelete && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onDelete(branch);
            onClose();
          }}
          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--status-deleted)' }}
        >
          <Trash2 size={12} />
          <span>Delete...</span>
        </button>
      )}
    </div>
  );
}
