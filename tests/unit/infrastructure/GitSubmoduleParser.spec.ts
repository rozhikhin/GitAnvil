import { describe, expect, it } from 'vitest';
import { parseGitSubmoduleStatus } from '@infra/git/parsers/GitSubmoduleParser';

describe('GitSubmoduleParser', () => {
  it('parses clean, uninitialized, modified, and conflicted submodules with .gitmodules URLs', () => {
    const statusOutput = [
      ' 1111222233334444555566667777888899990000 libs/design-tokens (v1.2.0)',
      '-aaaa1111bbbb2222cccc3333dddd4444eeee5555 libs/git fixtures',
      '+bbbb2222cccc3333dddd4444eeee5555ffff6666 vendor/ui-kit (heads/main)',
      'Ucccc3333dddd4444eeee5555ffff666600001111 vendor/conflict-pkg',
    ].join('\r\n');

    const gitmodulesConfig = [
      'submodule.design-tokens.path libs/design-tokens',
      'submodule.design-tokens.url https://example.com/design-tokens.git',
      'submodule.fixtures.path libs/git fixtures',
      'submodule.fixtures.url git@github.com:org/git-fixtures.git',
    ].join('\r\n');

    const parsed = parseGitSubmoduleStatus(statusOutput, gitmodulesConfig);
    expect(parsed).toEqual([
      {
        name: 'design-tokens',
        path: 'libs/design-tokens',
        url: 'https://example.com/design-tokens.git',
        commitHash: '1111222233334444555566667777888899990000',
        shortHash: '1111222',
        state: 'clean',
        describe: 'v1.2.0',
      },
      {
        name: 'fixtures',
        path: 'libs/git fixtures',
        url: 'git@github.com:org/git-fixtures.git',
        commitHash: 'aaaa1111bbbb2222cccc3333dddd4444eeee5555',
        shortHash: 'aaaa111',
        state: 'uninitialized',
        describe: null,
      },
      {
        name: 'ui-kit',
        path: 'vendor/ui-kit',
        url: null,
        commitHash: 'bbbb2222cccc3333dddd4444eeee5555ffff6666',
        shortHash: 'bbbb222',
        state: 'modified',
        describe: 'heads/main',
      },
      {
        name: 'conflict-pkg',
        path: 'vendor/conflict-pkg',
        url: null,
        commitHash: 'cccc3333dddd4444eeee5555ffff666600001111',
        shortHash: 'cccc333',
        state: 'conflict',
        describe: null,
      },
    ]);
  });
});
