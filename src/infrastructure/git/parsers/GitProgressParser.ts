export interface ParsedGitProgress {
  readonly phase: string;
  readonly percent: number | null;
}

const PROGRESS_PATTERN =
  /^(?:remote:\s*)?(Counting objects|Compressing objects|Receiving objects|Resolving deltas|Writing objects|Finding sources|Unpacking objects):\s*(?:(\d+)%\s*\([^)]*\)|\d+)/i;

/**
 * Parses a single progress line emitted on stderr by Git transport commands (`--progress`).
 */
export function parseGitProgressLine(rawLine: string): ParsedGitProgress | null {
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  const match = PROGRESS_PATTERN.exec(trimmed);
  if (!match?.[1]) return null;

  const percent = match[2] !== undefined ? Math.min(100, Math.max(0, Number(match[2]))) : null;
  return {
    phase: match[1],
    percent,
  };
}
