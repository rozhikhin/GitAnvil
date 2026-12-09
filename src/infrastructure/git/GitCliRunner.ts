import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { access } from 'node:fs/promises';
import { win32 as win32Path } from 'node:path';
import { promisify } from 'node:util';
import { gitCommandError, type AppError } from '@shared/kernel/errors';
import { err, ok, type Result } from '@shared/kernel/result';

const execFileAsync = promisify(execFile);

export interface GitCommandOutput {
  readonly stdout: string;
  readonly stderr: string;
}

export interface GitRunOptions {
  readonly cwd: string;
  readonly maxBufferBytes?: number;
  readonly allowExitCodes?: readonly number[];
}

export function buildGitArgs(args: readonly string[]): string[] {
  return ['-c', 'core.quotepath=false', '-c', 'i18n.logOutputEncoding=UTF-8', ...args];
}

export function getWindowsGitCandidatePaths(env: NodeJS.ProcessEnv): string[] {
  const candidates: string[] = [];
  const programFiles = env['ProgramFiles'];
  const programFilesX86 = env['ProgramFiles(x86)'];
  const localAppData = env['LocalAppData'];

  if (programFiles) {
    candidates.push(win32Path.join(programFiles, 'Git', 'cmd', 'git.exe'));
  }
  if (programFilesX86) {
    candidates.push(win32Path.join(programFilesX86, 'Git', 'cmd', 'git.exe'));
  }
  if (localAppData) {
    candidates.push(win32Path.join(localAppData, 'Programs', 'Git', 'cmd', 'git.exe'));
  }
  return candidates;
}

/**
 * Executes `git` directly without spawning a shell (`shell: false`), preventing command injection.
 */
export class GitCliRunner {
  private resolvedExecutable = 'git';

  async run(
    args: readonly string[],
    options: GitRunOptions,
  ): Promise<Result<GitCommandOutput, AppError>> {
    const fullArgs = buildGitArgs(args);

    try {
      return await this.execute(this.resolvedExecutable, fullArgs, options);
    } catch (cause) {
      const execErr = cause as NodeJS.ErrnoException & {
        code?: string | number;
        stdout?: string;
        stderr?: string;
      };

      if (execErr.code === 'ENOENT' && process.platform === 'win32') {
        const discovered = await this.discoverWindowsGit();
        if (discovered) {
          this.resolvedExecutable = discovered;
          try {
            return await this.execute(discovered, fullArgs, options);
          } catch (retryCause) {
            return this.mapExecError(args, retryCause, options);
          }
        }
      }

      return this.mapExecError(args, cause, options);
    }
  }

  private async execute(
    executable: string,
    fullArgs: readonly string[],
    options: GitRunOptions,
  ): Promise<Result<GitCommandOutput, AppError>> {
    const { stdout, stderr } = await execFileAsync(executable, [...fullArgs], {
      cwd: options.cwd,
      encoding: 'utf8',
      maxBuffer: options.maxBufferBytes ?? 16 * 1024 * 1024,
      windowsHide: true,
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
        GIT_EDITOR: 'true',
        LC_ALL: 'C',
      },
    });
    return ok({ stdout, stderr });
  }

  private mapExecError(
    args: readonly string[],
    cause: unknown,
    options: GitRunOptions,
  ): Result<GitCommandOutput, AppError> {
    const execErr = cause as NodeJS.ErrnoException & {
      code?: string | number;
      stdout?: string;
      stderr?: string;
    };

    if (typeof execErr.code === 'number' && options.allowExitCodes?.includes(execErr.code)) {
      return ok({
        stdout: execErr.stdout ?? '',
        stderr: execErr.stderr ?? '',
      });
    }

    if (execErr.code === 'ENOENT') {
      return err(
        gitCommandError(
          'Git executable not found',
          'Install Git (or Git for Windows) and ensure it is available on PATH.',
        ),
      );
    }

    const combinedOutput = [execErr.stderr, execErr.stdout]
      .map((part) => (part ?? '').trim())
      .filter((part) => part.length > 0)
      .join('\n');
    const detailsText = combinedOutput || (execErr.message ?? 'Git command failed').trim();
    return err(gitCommandError(`git ${args[0] ?? ''} failed`, detailsText));
  }

  private async discoverWindowsGit(): Promise<string | null> {
    for (const candidate of getWindowsGitCandidatePaths(process.env)) {
      try {
        await access(candidate, constants.X_OK);
        return candidate;
      } catch {
        // Continue checking remaining Windows install locations
      }
    }
    return null;
  }
}
