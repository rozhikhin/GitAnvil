export type ConflictKind =
  'content' | 'deleted-by-us' | 'deleted-by-them' | 'both-deleted' | 'binary';

export type ConflictResolutionMode = 'content' | 'ours' | 'theirs' | 'delete';

export type ConflictBlockChoice = 'ours' | 'theirs' | 'both-ours-first' | 'both-theirs-first';

export type ConflictLineEnding = '\n' | '\r\n';

export interface ConflictCommonSegment {
  readonly kind: 'common';
  readonly lines: readonly string[];
}

export interface ConflictHunkSegment {
  readonly kind: 'conflict';
  readonly id: number;
  readonly oursLabel: string;
  readonly theirsLabel: string;
  readonly baseLines: readonly string[] | null;
  readonly oursLines: readonly string[];
  readonly theirsLines: readonly string[];
}

export type ConflictSegment = ConflictCommonSegment | ConflictHunkSegment;

export interface ConflictFileDetails {
  readonly filePath: string;
  readonly kind: ConflictKind;
  readonly isBinary: boolean;
  readonly eol: ConflictLineEnding;
  readonly baseContent: string | null;
  readonly oursContent: string | null;
  readonly theirsContent: string | null;
  readonly workingContent: string | null;
  readonly oursLabel: string;
  readonly theirsLabel: string;
  readonly segments: readonly ConflictSegment[];
}
