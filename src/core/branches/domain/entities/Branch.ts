export type BranchKind = 'local' | 'remote';

export interface Branch {
  readonly name: string;
  readonly fullName: string;
  readonly kind: BranchKind;
  readonly isHead: boolean;
  readonly upstream: string | null;
  readonly ahead: number;
  readonly behind: number;
  readonly lastCommitHash: string;
  readonly isFavorite: boolean;
}
