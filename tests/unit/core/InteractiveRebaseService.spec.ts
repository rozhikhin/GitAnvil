import { describe, expect, it } from 'vitest';
import {
  buildRebaseMessageQueue,
  serializeRebaseTodo,
  validateInteractiveRebasePlan,
} from '@core/branches/domain/services/InteractiveRebaseService';
import { isErr, isOk } from '@shared/kernel/result';

describe('InteractiveRebaseService', () => {
  it('validates valid plans and rejects empty, leading squash/fixup, blank reword, and bad hashes', () => {
    expect(isErr(validateInteractiveRebasePlan([]))).toBe(true);

    // Leading squash even after drop must fail
    const leadingSquash = validateInteractiveRebasePlan([
      { hash: 'aaaa1111', subject: 'drop me', action: 'drop' },
      { hash: 'bbbb2222', subject: 'squash me', action: 'squash' },
    ]);
    expect(isErr(leadingSquash) && leadingSquash.error.code).toBe('VALIDATION_ERROR');

    // Leading fixup must fail
    const leadingFixup = validateInteractiveRebasePlan([
      { hash: 'bbbb2222', subject: 'fixup me', action: 'fixup' },
    ]);
    expect(isErr(leadingFixup) && leadingFixup.error.code).toBe('VALIDATION_ERROR');

    // Blank reword message must fail
    const blankReword = validateInteractiveRebasePlan([
      { hash: 'aaaa1111', subject: 'orig', action: 'reword', newMessage: '   ' },
    ]);
    expect(isErr(blankReword) && blankReword.error.code).toBe('VALIDATION_ERROR');

    // Invalid commit hash must fail
    const badHash = validateInteractiveRebasePlan([
      { hash: 'not-a-sha!', subject: 'bad', action: 'pick' },
    ]);
    expect(isErr(badHash) && badHash.error.code).toBe('VALIDATION_ERROR');

    // Valid mixed plan passes
    const valid = validateInteractiveRebasePlan([
      { hash: 'aaaa1111', subject: 'feat: base', action: 'pick' },
      { hash: 'bbbb2222', subject: 'feat: rename', action: 'reword', newMessage: 'feat: renamed' },
      { hash: 'cccc3333', subject: 'fix: minor', action: 'fixup' },
      { hash: 'dddd4444', subject: 'feat: fold', action: 'squash', newMessage: 'feat: combined' },
      { hash: 'eeee5555', subject: 'chore: edit', action: 'edit' },
      { hash: 'ffff6666', subject: 'chore: drop', action: 'drop' },
    ]);
    expect(isOk(valid)).toBe(true);
  });

  it('serializes todo lines safely by stripping newlines from commit subjects', () => {
    const todo = serializeRebaseTodo([
      { hash: 'aaaa1111', subject: 'feat: clean\ndrop bbbb2222', action: 'pick' },
      { hash: 'bbbb2222', subject: 'fix: second\r\nline', action: 'fixup' },
    ]);

    expect(todo).toBe('pick aaaa1111 feat: clean drop bbbb2222\nfixup bbbb2222 fix: second line\n');
  });

  it('builds exact ordered GIT_EDITOR message queue for reword, squash runs, and fixup', () => {
    const queue = buildRebaseMessageQueue([
      { hash: '1111aaaa', subject: 'p1', action: 'pick' },
      { hash: '2222bbbb', subject: 's1', action: 'squash' },
      { hash: '3333cccc', subject: 'f1', action: 'fixup' },
      { hash: '4444dddd', subject: 'r1', action: 'reword', newMessage: 'custom reword' },
      { hash: '5555eeee', subject: 'p2', action: 'pick' },
      { hash: '6666ffff', subject: 'f2', action: 'fixup' },
      { hash: '77770000', subject: 'p3', action: 'pick' },
      { hash: '88881111', subject: 's2', action: 'squash', newMessage: 'custom squash' },
      { hash: '99992222', subject: 'e1', action: 'edit' },
      { hash: '00003333', subject: 'd1', action: 'drop' },
    ]);

    // p1 + s1 + f1 -> 1 squash editor prompt (null = keep default combined)
    // r1 -> 1 reword editor prompt ('custom reword')
    // p2 + f2 -> 0 editor prompts (fixup skips editor!)
    // p3 + s2 -> 1 squash editor prompt ('custom squash')
    // e1, d1 -> 0 editor prompts
    expect(queue).toEqual([null, 'custom reword', 'custom squash']);
  });
});
