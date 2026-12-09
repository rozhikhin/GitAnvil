export type RebaseAction = 'pick' | 'reword' | 'edit' | 'squash' | 'fixup' | 'drop';

export interface InteractiveRebaseEntry {
  readonly hash: string;
  readonly shortHash: string;
  readonly subject: string;
  readonly body: string;
  readonly authorName: string;
  readonly authoredAt: string;
  readonly action: RebaseAction;
  readonly newMessage?: string;
}

export interface InteractiveRebasePlan {
  readonly baseCommit: string | null;
  readonly branchName: string | null;
  readonly entries: readonly InteractiveRebaseEntry[];
}

export interface InteractiveRebaseStepInput {
  readonly hash: string;
  readonly subject: string;
  readonly action: RebaseAction;
  readonly newMessage?: string;
}
