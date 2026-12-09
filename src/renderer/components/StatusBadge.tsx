import type { ChangeStatusDto } from '@shared/ipc/schemas';

const STATUS_META: Record<ChangeStatusDto, { label: string; colorVar: string; title: string }> = {
  modified: { label: 'M', colorVar: 'var(--status-modified)', title: 'Modified' },
  added: { label: 'A', colorVar: 'var(--status-added)', title: 'Added' },
  deleted: { label: 'D', colorVar: 'var(--status-deleted)', title: 'Deleted' },
  renamed: { label: 'R', colorVar: 'var(--status-modified)', title: 'Renamed' },
  untracked: { label: '?', colorVar: 'var(--status-untracked)', title: 'Unversioned' },
  conflicted: { label: 'U', colorVar: 'var(--status-conflicted)', title: 'Conflicted' },
};

export function StatusBadge({ status }: { status: ChangeStatusDto }) {
  const meta = STATUS_META[status];
  return (
    <span
      title={meta.title}
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[11px] font-bold"
      style={{ color: meta.colorVar }}
    >
      {meta.label}
    </span>
  );
}
