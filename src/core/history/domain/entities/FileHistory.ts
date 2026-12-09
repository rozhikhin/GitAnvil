import type { ChangeStatus } from '@core/changes/domain/entities/FileChange';
import type { Commit } from './Commit';

export interface FileHistoryEntry {
  readonly commit: Commit;
  readonly pathAtCommit: string;
  readonly previousPath: string | null;
  readonly status: ChangeStatus;
}

export interface FileHistoryResult {
  readonly filePath: string;
  readonly entries: readonly FileHistoryEntry[];
}
