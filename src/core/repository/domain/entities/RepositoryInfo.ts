export type ActiveGitOperation = 'merge' | 'rebase' | 'cherry-pick';

export interface RepositoryInfo {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly isDemo: boolean;
  readonly currentBranch: string | null;
  readonly headCommitHash: string | null;
  readonly isDetachedHead: boolean;
  readonly ahead: number;
  readonly behind: number;
  readonly activeOperation?: ActiveGitOperation | null;
  readonly remotes?: readonly string[];
}
