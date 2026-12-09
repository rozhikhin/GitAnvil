import { describe, expect, it } from 'vitest';
import {
  err,
  flatMapResult,
  isErr,
  isOk,
  mapResult,
  ok,
  unwrapOr,
  type Result,
} from '@shared/kernel/result';
import {
  gitCommandError,
  notAGitRepositoryError,
  repositoryNotFoundError,
  unexpectedError,
  validationError,
} from '@shared/kernel/errors';

describe('Result', () => {
  it('creates ok and err variants with type guards', () => {
    const success = ok(42);
    const failure = err(validationError('invalid input'));

    expect(isOk(success)).toBe(true);
    expect(isErr(success)).toBe(false);
    expect(success.value).toBe(42);

    expect(isOk(failure)).toBe(false);
    expect(isErr(failure)).toBe(true);
    expect(failure.error.code).toBe('VALIDATION_ERROR');
  });

  it('maps and flatMaps ok values while short-circuiting err values', () => {
    const doubled = mapResult(ok(21), (n) => n * 2);
    expect(isOk(doubled) && doubled.value).toBe(42);

    const failed = err(validationError('bad')) as Result<
      number,
      ReturnType<typeof validationError>
    >;
    const skippedMap = mapResult(failed, (n) => n * 2);
    expect(isErr(skippedMap) && skippedMap.error.message).toBe('bad');

    const chained = flatMapResult(ok('abc'), (s) =>
      s.length > 0 ? ok(s.toUpperCase()) : err(validationError('empty')),
    );
    expect(isOk(chained) && chained.value).toBe('ABC');

    expect(unwrapOr(failed, 99)).toBe(99);
    expect(unwrapOr(ok(10), 99)).toBe(10);
  });
});

describe('AppError factories', () => {
  it('constructs structured serializable errors for every domain error code', () => {
    expect(repositoryNotFoundError('/missing')).toEqual({
      code: 'REPOSITORY_NOT_FOUND',
      message: 'Repository path does not exist: /missing',
      details: '/missing',
    });
    expect(notAGitRepositoryError('/tmp/plain')).toEqual({
      code: 'NOT_A_GIT_REPOSITORY',
      message: 'Directory is not a Git repository: /tmp/plain',
      details: '/tmp/plain',
    });
    expect(gitCommandError('git commit failed', 'nothing to commit')).toEqual({
      code: 'GIT_COMMAND_ERROR',
      message: 'git commit failed',
      details: 'nothing to commit',
    });
    expect(unexpectedError(new Error('boom')).code).toBe('UNEXPECTED_ERROR');
  });
});
