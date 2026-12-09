import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  FolderGit2,
  GitBranch,
  Search,
  Tag,
  X,
} from 'lucide-react';
import type { BranchDto, RepositoryInfoDto, TagDto } from '@shared/ipc/schemas';

interface BranchesPaneProps {
  repository?: RepositoryInfoDto | null;
  branches: BranchDto[];
  tags: TagDto[];
  activeFilterBranch?: string;
  width?: number;
  onSelectBranch: (branchName: string | undefined) => void;
  onSelectTag?: (tag: TagDto) => void;
}

export function BranchesPane({
  repository,
  branches,
  tags,
  activeFilterBranch,
  width = 240,
  onSelectBranch,
  onSelectTag,
}: BranchesPaneProps) {
  const [filterText, setFilterText] = useState('');
  const [openSections, setOpenSections] = useState({
    local: true,
    remote: true,
    tags: true,
  });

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
      className="flex shrink-0 flex-col border-r"
      style={{
        width,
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
          localBranches.map((branch) => {
            const selected = activeFilterBranch === branch.name;
            return (
              <button
                key={branch.fullName}
                type="button"
                onClick={() => onSelectBranch(selected ? undefined : branch.name)}
                className="flex w-full items-center justify-between rounded px-2 py-1 text-left transition-colors hover:bg-[var(--bg-hover)]"
                style={{
                  backgroundColor: selected ? 'var(--bg-selection)' : 'transparent',
                  color: branch.isHead ? 'var(--text-strong)' : 'var(--text-primary)',
                }}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <GitBranch
                    size={12}
                    style={{ color: branch.isHead ? 'var(--accent)' : 'var(--text-secondary)' }}
                  />
                  <span className={branch.isHead ? 'truncate font-semibold' : 'truncate'}>
                    {branch.name}
                  </span>
                </span>
                {(branch.ahead > 0 || branch.behind > 0) && (
                  <span
                    className="ml-1 shrink-0 text-[10px]"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {branch.ahead > 0 ? `+${branch.ahead}` : ''}
                    {branch.behind > 0 ? ` -${branch.behind}` : ''}
                  </span>
                )}
              </button>
            );
          })}

        <SectionHeader
          title={`Remote (${remoteBranches.length})`}
          open={openSections.remote}
          onClick={() => toggle('remote')}
        />
        {openSections.remote &&
          remoteBranches.map((branch) => {
            const selected = activeFilterBranch === branch.name;
            return (
              <button
                key={branch.fullName}
                type="button"
                onClick={() => onSelectBranch(selected ? undefined : branch.name)}
                className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left transition-colors hover:bg-[var(--bg-hover)]"
                style={{
                  backgroundColor: selected ? 'var(--bg-selection)' : 'transparent',
                  color: 'var(--text-primary)',
                }}
              >
                <FolderGit2 size={12} style={{ color: 'var(--text-secondary)' }} />
                <span className="truncate">{branch.name}</span>
              </button>
            );
          })}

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
