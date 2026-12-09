export interface WorktreeInfo {
  readonly path: string;
  readonly name: string;
  readonly headCommitHash: string | null;
  readonly shortHash: string | null;
  readonly branch: string | null;
  readonly isBare: boolean;
  readonly isDetached: boolean;
  readonly isMain: boolean;
  readonly isCurrent: boolean;
  readonly isLocked: boolean;
  readonly lockReason: string | null;
  readonly isPrunable: boolean;
  readonly prunableReason: string | null;
}
