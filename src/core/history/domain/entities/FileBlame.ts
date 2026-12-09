export interface BlameLine {
  readonly lineNumber: number;
  readonly originalLineNumber: number;
  readonly commitHash: string;
  readonly shortHash: string;
  readonly authorName: string;
  readonly authorEmail: string;
  readonly authoredAt: string;
  readonly summary: string;
  readonly content: string;
  readonly isUncommitted: boolean;
}

export interface FileBlameResult {
  readonly filePath: string;
  readonly commitHash: string | null;
  readonly lines: readonly BlameLine[];
}
