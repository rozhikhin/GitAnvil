import { describe, expect, it } from 'vitest';
import { RepoPath } from '@core/repository/domain/value-objects/RepoPath';
import { isErr, isOk } from '@shared/kernel/result';

describe('RepoPath', () => {
  it('accepts valid filesystem paths and trims trailing slashes', () => {
    const res = RepoPath.create('/data/repos/my/GitAnvil/');
    expect(isOk(res)).toBe(true);
    if (isOk(res)) {
      expect(res.value.value).toBe('/data/repos/my/GitAnvil');
      expect(res.value.basename).toBe('GitAnvil');
      expect(res.value.isDemo).toBe(false);
    }
  });

  it('recognizes demo:// paths as Demo Workspace', () => {
    const res = RepoPath.create('demo://gitanvil');
    expect(isOk(res)).toBe(true);
    if (isOk(res)) {
      expect(res.value.isDemo).toBe(true);
      expect(res.value.basename).toBe('GitAnvil Demo');
    }
  });

  it('rejects empty or null-byte paths', () => {
    const empty = RepoPath.create('   ');
    expect(isErr(empty)).toBe(true);

    const nullByte = RepoPath.create('/tmp/\0bad');
    expect(isErr(nullByte)).toBe(true);
  });

  it('normalizes Windows paths, preserves drive roots and UNC shares, and preserves POSIX root', () => {
    const winPath = RepoPath.create('C:\\Users\\Alex\\Repos\\GitAnvil\\');
    expect(isOk(winPath)).toBe(true);
    if (isOk(winPath)) {
      expect(winPath.value.value).toBe('C:\\Users\\Alex\\Repos\\GitAnvil');
      expect(winPath.value.basename).toBe('GitAnvil');
    }

    const driveRootBack = RepoPath.create('C:\\');
    expect(isOk(driveRootBack) && driveRootBack.value.value).toBe('C:\\');

    const driveRootForward = RepoPath.create('C:/');
    expect(isOk(driveRootForward) && driveRootForward.value.value).toBe('C:/');

    const uncPath = RepoPath.create('\\\\fileserver\\repos\\GitAnvil\\');
    expect(isOk(uncPath)).toBe(true);
    if (isOk(uncPath)) {
      expect(uncPath.value.value).toBe('\\\\fileserver\\repos\\GitAnvil');
      expect(uncPath.value.basename).toBe('GitAnvil');
    }

    const posixRoot = RepoPath.create('/');
    expect(isOk(posixRoot) && posixRoot.value.value).toBe('/');
  });
});
