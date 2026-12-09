import { execFile, spawn } from 'node:child_process';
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
  readonly env?: Readonly<Record<string, string>>;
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

  async runWithProgress(
    args: readonly string[],
    options: GitRunOptions,
    onProgressLine?: (line: string) => void,
  ): Promise<Result<GitCommandOutput, AppError>> {
    return this.runSpawnWithFallback(args, options, {
      ...(onProgressLine ? { onProgressLine } : {}),
    });
  }

  async runWithStdin(
    args: readonly string[],
    options: GitRunOptions,
    stdin: string,
  ): Promise<Result<GitCommandOutput, AppError>> {
    return this.runSpawnWithFallback(args, options, { stdin });
  }

  async runBuffer(
    args: readonly string[],
    options: GitRunOptions,
  ): Promise<Result<Buffer, AppError>> {
    const fullArgs = buildGitArgs(args);

    try {
      return await this.executeBuffer(this.resolvedExecutable, fullArgs, options);
    } catch (cause) {
      const execErr = cause as NodeJS.ErrnoException;
      if (execErr.code === 'ENOENT' && process.platform === 'win32') {
        const discovered = await this.discoverWindowsGit();
        if (discovered) {
          this.resolvedExecutable = discovered;
          try {
            return await this.executeBuffer(discovered, fullArgs, options);
          } catch (retryCause) {
            return err(this.mapBufferExecError(args, retryCause));
          }
        }
      }
      return err(this.mapBufferExecError(args, cause));
    }
  }

  private async runSpawnWithFallback(
    args: readonly string[],
    options: GitRunOptions,
    io: { readonly onProgressLine?: (line: string) => void; readonly stdin?: string },
  ): Promise<Result<GitCommandOutput, AppError>> {
    const fullArgs = buildGitArgs(args);

    const firstAttempt = await this.spawnOnce(this.resolvedExecutable, args, fullArgs, options, io);
    if (firstAttempt.enoent && process.platform === 'win32') {
      const discovered = await this.discoverWindowsGit();
      if (discovered) {
        this.resolvedExecutable = discovered;
        const retry = await this.spawnOnce(discovered, args, fullArgs, options, io);
        return retry.result;
      }
    }
    return firstAttempt.result;
  }

  private spawnOnce(
    executable: string,
    rawArgs: readonly string[],
    fullArgs: readonly string[],
    options: GitRunOptions,
    io: { readonly onProgressLine?: (line: string) => void; readonly stdin?: string },
  ): Promise<{ enoent: boolean; result: Result<GitCommandOutput, AppError> }> {
    return new Promise((resolvePromise) => {
      const child = spawn(executable, [...fullArgs], {
        cwd: options.cwd,
        shell: false,
        windowsHide: true,
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: '0',
          GIT_EDITOR: 'true',
          LC_ALL: 'C',
          ...(options.env ?? {}),
        },
      });

      let stdout = '';
      let stderr = '';
      let remainder = '';
      let settled = false;

      const finish = (enoent: boolean, result: Result<GitCommandOutput, AppError>) => {
        if (settled) return;
        settled = true;
        resolvePromise({ enoent, result });
      };

      child.stdout?.setEncoding('utf8');
      child.stderr?.setEncoding('utf8');

      child.stdout?.on('data', (chunk: string) => {
        stdout += chunk;
      });

      child.stderr?.on('data', (chunk: string) => {
        stderr += chunk;
        if (!io.onProgressLine) return;
        const parts = (remainder + chunk).split(/[\r\n]+/);
        remainder = parts.pop() ?? '';
        for (const part of parts) {
          if (part.trim().length > 0) {
            io.onProgressLine(part);
          }
        }
      });

      child.on('error', (cause: NodeJS.ErrnoException) => {
        finish(cause.code === 'ENOENT', this.mapExecError(rawArgs, cause, options));
      });

      child.on('close', (exitCode) => {
        if (io.onProgressLine && remainder.trim().length > 0) {
          io.onProgressLine(remainder);
        }
        if (exitCode === 0 || (exitCode !== null && options.allowExitCodes?.includes(exitCode))) {
          finish(false, ok({ stdout, stderr }));
          return;
        }
        finish(false, this.mapExecError(rawArgs, { code: exitCode ?? 1, stdout, stderr }, options));
      });

      if (io.stdin !== undefined) {
        child.stdin?.end(io.stdin, 'utf8');
      } else {
        child.stdin?.end();
      }
    });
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
        ...(options.env ?? {}),
      },
    });
    return ok({ stdout, stderr });
  }

  private async executeBuffer(
    executable: string,
    fullArgs: readonly string[],
    options: GitRunOptions,
  ): Promise<Result<Buffer, AppError>> {
    const { stdout } = await execFileAsync(executable, [...fullArgs], {
      cwd: options.cwd,
      encoding: 'buffer',
      maxBuffer: options.maxBufferBytes ?? 16 * 1024 * 1024,
      windowsHide: true,
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
        GIT_EDITOR: 'true',
        LC_ALL: 'C',
        ...(options.env ?? {}),
      },
    });
    return ok(Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout));
  }

  private mapBufferExecError(args: readonly string[], cause: unknown): AppError {
    const mapped = this.mapExecError(args, cause, { cwd: '' });
    if ('error' in mapped) {
      return mapped.error;
    }
    return gitCommandError(`git ${args[0] ?? ''} failed`);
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
