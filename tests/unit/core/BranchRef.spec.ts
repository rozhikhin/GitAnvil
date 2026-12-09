import { describe, expect, it } from 'vitest';
import { BranchRef } from '@core/branches/domain/value-objects/BranchRef';
import { isErr, isOk } from '@shared/kernel/result';

describe('BranchRef', () => {
  it('accepts valid branch names', () => {
    const res = BranchRef.create('feature/dag-renderer');
    expect(isOk(res)).toBe(true);
    if (isOk(res)) {
      expect(res.value.value).toBe('feature/dag-renderer');
    }
  });

  it('rejects malformed or dangerous git ref names', () => {
    for (const invalid of [
      '',
      '  ',
      '-leading-dash',
      'feature..broken',
      'feature//broken',
      'branch.lock',
      'bad space',
      'bad~tilde',
      'bad^caret',
      'bad:colon',
      '/leading-slash',
      'trailing-slash/',
      'trailing-dot.',
      'bad\x00null',
      'bad\x1fctrl',
    ]) {
      expect(isErr(BranchRef.create(invalid)), `Expected ${invalid} to fail`).toBe(true);
    }
  });
});
