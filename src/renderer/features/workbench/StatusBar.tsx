import { GitBranch } from 'lucide-react';
import type { RepositoryInfoDto } from '@shared/ipc/schemas';

interface StatusBarProps {
  repository: RepositoryInfoDto | null;
  changesCount: number;
  statusMessage: string;
  appVersion: string;
}

export function StatusBar({ repository, changesCount, statusMessage, appVersion }: StatusBarProps) {
  return (
    <footer
      className="flex h-6 shrink-0 items-center justify-between border-t px-3 text-[11px]"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-secondary)',
      }}
    >
      <div className="flex items-center gap-3 overflow-hidden">
        <span className="truncate font-mono-code" title={repository?.path}>
          {repository?.path ?? 'No repository'}
        </span>
        <span style={{ color: 'var(--border-strong)' }}>|</span>
        <span className="truncate">{statusMessage}</span>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span>{changesCount} uncommitted</span>
        {repository && (
          <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-primary)' }}>
            <GitBranch size={11} />
            {repository.currentBranch ?? 'DETACHED'}
          </span>
        )}
        <span style={{ color: 'var(--text-muted)' }}>v{appVersion}</span>
      </div>
    </footer>
  );
}
