export type SubmoduleState = 'clean' | 'uninitialized' | 'modified' | 'conflict';

export interface SubmoduleInfo {
  readonly name: string;
  readonly path: string;
  readonly url: string | null;
  readonly commitHash: string;
  readonly shortHash: string;
  readonly state: SubmoduleState;
  readonly describe: string | null;
}
