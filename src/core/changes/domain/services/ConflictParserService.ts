import type {
  ConflictBlockChoice,
  ConflictLineEnding,
  ConflictSegment,
} from '../entities/ConflictFile';

export interface ParsedConflictMarkersResult {
  readonly eol: ConflictLineEnding;
  readonly segments: ConflictSegment[];
  readonly oursLabel: string | null;
  readonly theirsLabel: string | null;
}

const UNRESOLVED_MARKER_REGEX = /^(?:<{7}(?: .*|$)|={7}$|>{7}(?: .*|$))/m;

export function detectLineEnding(raw: string): ConflictLineEnding {
  return raw.includes('\r\n') ? '\r\n' : '\n';
}

export function restoreLineEndings(content: string, eol: ConflictLineEnding): string {
  const lf = content.replace(/\r\n/g, '\n');
  return eol === '\r\n' ? lf.replace(/\n/g, '\r\n') : lf;
}

export function hasUnresolvedConflictMarkers(content: string): boolean {
  const normalized = content.replace(/\r\n/g, '\n');
  return UNRESOLVED_MARKER_REGEX.test(normalized);
}

/**
 * Parses standard 2-way and `diff3`/`zdiff3` conflict markers into structured common and conflict segments.
 */
export function parseConflictMarkers(rawText: string): ParsedConflictMarkersResult {
  const eol = detectLineEnding(rawText);
  const normalized = rawText.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');

  const segments: ConflictSegment[] = [];
  let commonBuffer: string[] = [];
  let state: 'common' | 'ours' | 'base' | 'theirs' = 'common';
  let conflictId = 0;
  let currentOursLabel = 'Yours';
  let currentTheirsLabel = 'Theirs';
  let firstOursLabel: string | null = null;
  let firstTheirsLabel: string | null = null;
  let oursLines: string[] = [];
  let baseLines: string[] | null = null;
  let theirsLines: string[] = [];

  const flushCommon = () => {
    if (commonBuffer.length > 0) {
      segments.push({ kind: 'common', lines: commonBuffer });
      commonBuffer = [];
    }
  };

  for (const line of lines) {
    if (state === 'common') {
      if (line.startsWith('<<<<<<<')) {
        flushCommon();
        const label = line.slice(7).trim();
        currentOursLabel = label || 'Yours';
        firstOursLabel ??= currentOursLabel;
        oursLines = [];
        baseLines = null;
        theirsLines = [];
        state = 'ours';
        continue;
      }
      commonBuffer.push(line);
      continue;
    }

    if (state === 'ours') {
      if (line.startsWith('|||||||')) {
        baseLines = [];
        state = 'base';
        continue;
      }
      if (line === '=======') {
        state = 'theirs';
        continue;
      }
      oursLines.push(line);
      continue;
    }

    if (state === 'base') {
      if (line === '=======') {
        state = 'theirs';
        continue;
      }
      baseLines?.push(line);
      continue;
    }

    // state === 'theirs'
    if (line.startsWith('>>>>>>>')) {
      const label = line.slice(7).trim();
      currentTheirsLabel = label || 'Theirs';
      firstTheirsLabel ??= currentTheirsLabel;
      segments.push({
        kind: 'conflict',
        id: conflictId++,
        oursLabel: currentOursLabel,
        theirsLabel: currentTheirsLabel,
        baseLines,
        oursLines,
        theirsLines,
      });
      state = 'common';
      continue;
    }
    theirsLines.push(line);
  }

  // Handle unterminated conflict block defensively by appending leftover lines as common
  if (state !== 'common') {
    commonBuffer.push(...oursLines, ...(baseLines ?? []), ...theirsLines);
  }
  flushCommon();

  return {
    eol,
    segments,
    oursLabel: firstOursLabel,
    theirsLabel: firstTheirsLabel,
  };
}

/**
 * Synthesizes normalized LF file text from parsed conflict segments and per-block choices.
 */
export function synthesizeResolvedContent(
  segments: readonly ConflictSegment[],
  choices: Readonly<Record<number, ConflictBlockChoice>>,
): string {
  const outputLines: string[] = [];

  for (const segment of segments) {
    if (segment.kind === 'common') {
      outputLines.push(...segment.lines);
      continue;
    }

    const choice = choices[segment.id];
    if (choice === 'ours') {
      outputLines.push(...segment.oursLines);
    } else if (choice === 'theirs') {
      outputLines.push(...segment.theirsLines);
    } else if (choice === 'both-ours-first') {
      outputLines.push(...segment.oursLines, ...segment.theirsLines);
    } else if (choice === 'both-theirs-first') {
      outputLines.push(...segment.theirsLines, ...segment.oursLines);
    } else {
      outputLines.push(
        `<<<<<<< ${segment.oursLabel}`,
        ...segment.oursLines,
        ...(segment.baseLines ? ['||||||| base', ...segment.baseLines] : []),
        '=======',
        ...segment.theirsLines,
        `>>>>>>> ${segment.theirsLabel}`,
      );
    }
  }

  return outputLines.join('\n');
}
