import type { ConflictSegmentDto } from '@shared/ipc/schemas';

export type UiBlockChoice = 'ours' | 'theirs' | 'both-ours-first' | 'both-theirs-first';

const UNRESOLVED_MARKER_REGEX = /^(?:<{7}(?: .*|$)|={7}$|>{7}(?: .*|$))/m;

export function hasClientConflictMarkers(content: string): boolean {
  return UNRESOLVED_MARKER_REGEX.test(content.replace(/\r\n/g, '\n'));
}

export function buildResolvedTextFromChoices(
  segments: readonly ConflictSegmentDto[],
  choices: Readonly<Record<number, UiBlockChoice>>,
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
