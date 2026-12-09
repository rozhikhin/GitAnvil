export type ChangeStatus =
  'modified' | 'added' | 'deleted' | 'renamed' | 'untracked' | 'conflicted';

export interface FileChange {
  readonly path: string;
  readonly oldPath: string | null;
  readonly status: ChangeStatus;
  readonly staged: boolean;
  readonly unstaged: boolean;
  readonly insertions: number | null;
  readonly deletions: number | null;
}
