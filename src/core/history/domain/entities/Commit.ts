import type { FileChange } from '@core/changes/domain/entities/FileChange';

export type RefKind = 'head' | 'local-branch' | 'remote-branch' | 'tag';

export interface CommitRef {
  readonly name: string;
  readonly kind: RefKind;
}

export interface Commit {
  readonly hash: string;
  readonly shortHash: string;
  readonly parentHashes: readonly string[];
  readonly authorName: string;
  readonly authorEmail: string;
  readonly authoredAt: string;
  readonly subject: string;
  readonly body: string;
  readonly refs: readonly CommitRef[];
}

export interface CommitDetails {
  readonly commit: Commit;
  readonly changedFiles: readonly FileChange[];
}

export interface CommitFilter {
  readonly query?: string;
  readonly branch?: string;
  readonly author?: string;
  readonly skip?: number;
  readonly limit?: number;
}
