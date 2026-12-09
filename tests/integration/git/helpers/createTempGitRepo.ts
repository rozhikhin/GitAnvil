import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface TempGitRepo {
  readonly path: string;
  runGit(args: string[]): Promise<string>;
  writeRepoFile(relPath: string, content: string | Uint8Array): Promise<void>;
  cleanup(): Promise<void>;
}

export async function createTempGitRepo(): Promise<TempGitRepo> {
  const repoPath = await mkdtemp(join(tmpdir(), 'gitanvil-it-'));

  async function runGit(args: string[]): Promise<string> {
    const { stdout } = await execFileAsync('git', args, {
      cwd: repoPath,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    });
    return stdout;
  }

  async function writeRepoFile(relPath: string, content: string | Uint8Array): Promise<void> {
    await writeFile(join(repoPath, relPath), content);
  }

  await runGit(['init', '-b', 'main']);
  await runGit(['config', 'user.name', 'GitAnvil Tester']);
  await runGit(['config', 'user.email', 'tester@gitanvil.dev']);
  await runGit(['config', 'commit.gpgsign', 'false']);
  await runGit(['config', 'core.autocrlf', 'false']);

  await writeRepoFile('README.md', '# Temp Repo\nline 2\n');
  await runGit(['add', 'README.md']);
  await runGit(['commit', '-m', 'chore: initial commit']);
  await runGit(['tag', 'v0.1.0']);

  // Create feature branch, commit, and merge back with --no-ff for DAG testing
  await runGit(['checkout', '-b', 'feature/alpha']);
  await writeRepoFile('alpha.ts', 'export const alpha = 1;\n');
  await runGit(['add', 'alpha.ts']);
  await runGit(['commit', '-m', 'feat: add alpha module']);

  await runGit(['checkout', 'main']);
  await runGit(['merge', '--no-ff', 'feature/alpha', '-m', 'Merge feature/alpha into main']);

  // Working tree modifications: one modified tracked file, one untracked file
  await writeRepoFile('README.md', '# Temp Repo\nline 2 updated\nline 3 added\n');
  await writeRepoFile('notes.txt', 'untracked note\n');

  return {
    path: repoPath,
    runGit,
    writeRepoFile,
    cleanup: async () => {
      await rm(repoPath, { recursive: true, force: true });
    },
  };
}
