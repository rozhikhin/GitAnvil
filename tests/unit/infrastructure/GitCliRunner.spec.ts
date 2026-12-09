import { describe, expect, it } from 'vitest';
import { buildGitArgs, getWindowsGitCandidatePaths } from '@infra/git/GitCliRunner';

describe('GitCliRunner cross-platform helpers', () => {
  it('prepends core.quotepath=false and UTF-8 log output encoding before subcommand args', () => {
    expect(buildGitArgs(['status', '--porcelain=v2'])).toEqual([
      '-c',
      'core.quotepath=false',
      '-c',
      'i18n.logOutputEncoding=UTF-8',
      'status',
      '--porcelain=v2',
    ]);
  });

  it('builds standard Git for Windows candidate executable paths from env variables', () => {
    const candidates = getWindowsGitCandidatePaths({
      ProgramFiles: 'C:\\Program Files',
      'ProgramFiles(x86)': 'C:\\Program Files (x86)',
      LocalAppData: 'C:\\Users\\Alex\\AppData\\Local',
    });

    expect(candidates).toEqual([
      'C:\\Program Files\\Git\\cmd\\git.exe',
      'C:\\Program Files (x86)\\Git\\cmd\\git.exe',
      'C:\\Users\\Alex\\AppData\\Local\\Programs\\Git\\cmd\\git.exe',
    ]);
  });
});
