import { describe, expect, it } from 'vitest';
import { CommitHash } from '@core/history/domain/value-objects/CommitHash';
import { isErr, isOk } from '@shared/kernel/result';

describe('CommitHash', () => {
  it('accepts valid SHA-1 / SHA-256 hex strings and normalizes lowercase', () => {
    const res = CommitHash.create('A1B2C3D4E5F60718293A4B5C6D7E8F9012345678');
    expect(isOk(res)).toBe(true);
    if (isOk(res)) {
      expect(res.value.value).toBe('a1b2c3d4e5f60718293a4b5c6d7e8f9012345678');
      expect(res.value.short(7)).toBe('a1b2c3d');
    }
  });

  it('rejects invalid or short commit hashes', () => {
    expect(isErr(CommitHash.create('abc'))).toBe(true);
    expect(isErr(CommitHash.create('zzzzzzz'))).toBe(true);
  });
});
