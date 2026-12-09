import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve, sep } from 'node:path';
import type { Branch } from '@core/branches/domain/entities/Branch';
import type {
  InteractiveRebaseEntry,
  InteractiveRebasePlan,
} from '@core/branches/domain/entities/InteractiveRebase';
import type { ShelfEntry } from '@core/branches/domain/entities/ShelfEntry';
import type { Tag } from '@core/branches/domain/entities/Tag';
import type {
  ConflictFileDetails,
  ConflictKind,
  ConflictSegment,
} from '@core/changes/domain/entities/ConflictFile';
import {
  detectLineEnding,
  parseConflictMarkers,
  restoreLineEndings,
} from '@core/changes/domain/services/ConflictParserService';
import {
  buildSideBySideRows,
  type DiffLine,
  type FileDiff,
} from '@core/changes/domain/entities/FileDiff';
import type { ChangeStatus, FileChange } from '@core/changes/domain/entities/FileChange';
import type { Commit, CommitDetails, CommitFilter } from '@core/history/domain/entities/Commit';
import type { FileBlameResult } from '@core/history/domain/entities/FileBlame';
import type { FileHistoryResult } from '@core/history/domain/entities/FileHistory';
import type {
  ActiveGitOperation,
  RepositoryInfo,
} from '@core/repository/domain/entities/RepositoryInfo';
import type { SubmoduleInfo } from '@core/repository/domain/entities/SubmoduleInfo';
import type { WorktreeInfo } from '@core/repository/domain/entities/WorktreeInfo';
import type {
  AddWorktreeInput,
  ApplyPatchInput,
  ApplyShelfInput,
  BranchOperationOutcome,
  CheckoutInput,
  CherryPickInput,
  CommitChangesInput,
  CreateBranchInput,
  CreateShelfInput,
  DeleteBranchInput,
  DropShelfInput,
  ExecuteInteractiveRebaseInput,
  FetchInput,
  GetFileDiffOptions,
  GitRepositoryPort,
  InitSubmoduleInput,
  MergeBranchInput,
  PullInput,
  PushInput,
  RebaseBranchInput,
  RemoteProgressCallback,
  RemoteSyncOperation,
  RemoveWorktreeInput,
  ResolveConflictInput,
  UpdateSubmoduleInput,
} from '@core/repository/domain/ports/GitRepositoryPort';
import { RepoPath } from '@core/repository/domain/value-objects/RepoPath';
import {
  notAGitRepositoryError,
  repositoryNotFoundError,
  validationError,
  type AppError,
} from '@shared/kernel/errors';
import { err, isErr, ok, type Result } from '@shared/kernel/result';
import { GitCliRunner } from './GitCliRunner';
import {
  GIT_BRANCH_FORMAT,
  GIT_TAG_FORMAT,
  parseGitBranches,
  parseGitTags,
} from './parsers/GitBranchParser';
import { parseGitDiff } from './parsers/GitDiffParser';
import { parseGitBlamePorcelain } from './parsers/GitBlameParser';
import { classifyGitError } from './parsers/GitErrorClassifier';
import { GIT_FILE_HISTORY_FORMAT, parseGitFileHistory } from './parsers/GitFileHistoryParser';
import { GIT_LOG_FORMAT, parseGitLog } from './parsers/GitLogParser';
import { parseGitProgressLine } from './parsers/GitProgressParser';
import { parseGitStatus } from './parsers/GitStatusParser';
import { parseGitSubmoduleStatus } from './parsers/GitSubmoduleParser';
import { parseGitWorktrees } from './parsers/GitWorktreeParser';

export class GitCliAdapter implements GitRepositoryPort {
  constructor(private readonly runner: GitCliRunner = new GitCliRunner()) {}

  async isValidRepository(repoPath: string): Promise<Result<boolean, AppError>> {
    try {
      const info = await stat(repoPath);
      if (!info.isDirectory()) {
        return err(repositoryNotFoundError(repoPath));
      }
    } catch {
      return err(repositoryNotFoundError(repoPath));
    }

    const res = await this.runner.run(['rev-parse', '--is-inside-work-tree'], { cwd: repoPath });
    if (isErr(res) || res.value.stdout.trim() !== 'true') {
      return err(notAGitRepositoryError(repoPath));
    }
    return ok(true);
  }

  async getRepositoryInfo(repoPath: string): Promise<Result<RepositoryInfo, AppError>> {
    const statusRes = await this.runner.run(['status', '--porcelain=v2', '--branch', '-z'], {
      cwd: repoPath,
    });
    if (isErr(statusRes)) {
      return statusRes;
    }

    const parsed = parseGitStatus(statusRes.value.stdout);
    const [activeOperation, remotes] = await Promise.all([
      this.detectActiveOperation(repoPath),
      this.listRemotes(repoPath),
    ]);
    const repoPathObj = RepoPath.create(repoPath);
    const repoName = !isErr(repoPathObj)
      ? repoPathObj.value.basename
      : basename(repoPath) || repoPath;
    return ok({
      id: repoPath,
      name: repoName,
      path: repoPath,
      isDemo: false,
      currentBranch: parsed.branch.head,
      headCommitHash: parsed.branch.oid,
      isDetachedHead: parsed.branch.isDetached,
      ahead: parsed.branch.ahead,
      behind: parsed.branch.behind,
      activeOperation,
      remotes,
    });
  }

  async getBranches(repoPath: string): Promise<Result<Branch[], AppError>> {
    const res = await this.runner.run(
      ['for-each-ref', `--format=${GIT_BRANCH_FORMAT}`, 'refs/heads', 'refs/remotes'],
      { cwd: repoPath },
    );
    if (isErr(res)) return res;
    return ok(parseGitBranches(res.value.stdout));
  }

  async getTags(repoPath: string): Promise<Result<Tag[], AppError>> {
    const res = await this.runner.run(
      ['for-each-ref', '--sort=-creatordate', `--format=${GIT_TAG_FORMAT}`, 'refs/tags'],
      { cwd: repoPath },
    );
    if (isErr(res)) return res;
    return ok(parseGitTags(res.value.stdout));
  }

  async getCommitLog(repoPath: string, filter?: CommitFilter): Promise<Result<Commit[], AppError>> {
    const hasCommits = await this.runner.run(['rev-parse', '--verify', 'HEAD'], {
      cwd: repoPath,
    });
    if (isErr(hasCommits)) {
      // Unborn repository with zero commits yet
      return ok([]);
    }

    const limit = filter?.limit ?? 200;
    const skip = Math.max(0, filter?.skip ?? 0);
    const args = ['log', `--max-count=${limit}`, '--date-order', `--format=${GIT_LOG_FORMAT}`];

    if (skip > 0) {
      args.push(`--skip=${skip}`);
    }

    if (filter?.branch && filter.branch.trim().length > 0) {
      args.push(filter.branch.trim());
    } else {
      args.push('--all');
    }

    if (filter?.author && filter.author.trim().length > 0) {
      args.push(`--author=${filter.author.trim()}`);
    }

    if (filter?.query && filter.query.trim().length > 0) {
      args.push('--regexp-ignore-case', `--grep=${filter.query.trim()}`);
    }

    const res = await this.runner.run(args, {
      cwd: repoPath,
      maxBufferBytes: 32 * 1024 * 1024,
    });
    if (isErr(res)) return res;

    let commits = parseGitLog(res.value.stdout);
    if (skip === 0 && filter?.query && filter.query.trim().length > 0) {
      const q = filter.query.trim().toLowerCase();
      // Also match short/full hash or author if grep missed it
      if (commits.length === 0) {
        const fallbackRes = await this.runner.run(
          ['log', `--max-count=${limit}`, '--date-order', `--format=${GIT_LOG_FORMAT}`, '--all'],
          { cwd: repoPath, maxBufferBytes: 32 * 1024 * 1024 },
        );
        if (!isErr(fallbackRes)) {
          commits = parseGitLog(fallbackRes.value.stdout).filter(
            (c) =>
              c.hash.toLowerCase().includes(q) ||
              c.subject.toLowerCase().includes(q) ||
              c.body.toLowerCase().includes(q) ||
              c.authorName.toLowerCase().includes(q),
          );
        }
      }
    }

    return ok(commits);
  }

  async getCommitDetails(
    repoPath: string,
    commitHash: string,
  ): Promise<Result<CommitDetails, AppError>> {
    const logRes = await this.runner.run(
      ['log', '-n', '1', `--format=${GIT_LOG_FORMAT}`, commitHash],
      { cwd: repoPath },
    );
    if (isErr(logRes)) return logRes;

    const parsedCommits = parseGitLog(logRes.value.stdout);
    const commit = parsedCommits[0];
    if (!commit) {
      return err(notAGitRepositoryError(repoPath));
    }

    const filesRes = await this.runner.run(
      [
        'diff-tree',
        '--no-commit-id',
        '--name-status',
        '-r',
        '-m',
        '--first-parent',
        '--root',
        '-z',
        commitHash,
      ],
      { cwd: repoPath },
    );
    if (isErr(filesRes)) return filesRes;

    const changedFiles = this.parseNameStatusZ(filesRes.value.stdout);
    return ok({ commit, changedFiles });
  }

  async getWorkingTreeChanges(repoPath: string): Promise<Result<FileChange[], AppError>> {
    const res = await this.runner.run(['status', '--porcelain=v2', '--branch', '-z'], {
      cwd: repoPath,
    });
    if (isErr(res)) return res;
    return ok(parseGitStatus(res.value.stdout).changes);
  }

  async getFileDiff(
    repoPath: string,
    filePath: string,
    options?: GetFileDiffOptions,
  ): Promise<Result<FileDiff, AppError>> {
    if (options?.stashRef) {
      const res = await this.runner.run(['stash', 'show', '-p', options.stashRef, '--', filePath], {
        cwd: repoPath,
      });
      if (isErr(res)) return res;
      return ok(parseGitDiff(filePath, res.value.stdout, 'modified'));
    }

    if (options?.commitHash) {
      const res = await this.runner.run(
        [
          'show',
          '--format=',
          '--patch',
          '-m',
          '--first-parent',
          options.commitHash,
          '--',
          filePath,
        ],
        { cwd: repoPath },
      );
      if (isErr(res)) return res;
      return ok(parseGitDiff(filePath, res.value.stdout, 'modified'));
    }

    const containedPath = this.resolveContainedFilePath(repoPath, filePath);
    if (isErr(containedPath)) {
      return containedPath;
    }

    const statusRes = await this.getWorkingTreeChanges(repoPath);
    const matching = !isErr(statusRes)
      ? statusRes.value.find((f) => f.path === filePath)
      : undefined;

    if (matching?.status === 'untracked' && options?.scope !== 'staged') {
      return this.readUntrackedFileDiff(containedPath.value, filePath);
    }

    const effectiveScope = options?.scope ?? (options?.staged ? 'staged' : 'head');
    const diffArgs =
      effectiveScope === 'staged'
        ? ['diff', '--cached', '--', filePath]
        : effectiveScope === 'unstaged'
          ? ['diff', '--', filePath]
          : ['diff', 'HEAD', '--', filePath];

    let diffRes = await this.runner.run(diffArgs, { cwd: repoPath });
    if (isErr(diffRes)) {
      // Unborn repository without HEAD: compare index against empty tree
      diffRes = await this.runner.run(['diff', '--cached', '--', filePath], { cwd: repoPath });
      if (isErr(diffRes)) return diffRes;
    }

    return ok(
      parseGitDiff(
        filePath,
        diffRes.value.stdout,
        matching?.status ?? 'modified',
        matching?.oldPath ?? null,
      ),
    );
  }

  async getFileHistory(
    repoPath: string,
    filePath: string,
    limit = 100,
  ): Promise<Result<FileHistoryResult, AppError>> {
    const containedPath = this.resolveContainedFilePath(repoPath, filePath);
    if (isErr(containedPath)) return containedPath;

    const res = await this.runner.run(
      [
        'log',
        '--follow',
        `--max-count=${limit}`,
        '--name-status',
        `--format=${GIT_FILE_HISTORY_FORMAT}`,
        '--',
        filePath,
      ],
      { cwd: repoPath },
    );
    if (isErr(res)) {
      return err(classifyGitError('file history', res.error));
    }

    return ok({
      filePath,
      entries: parseGitFileHistory(res.value.stdout, filePath),
    });
  }

  async getFileBlame(
    repoPath: string,
    filePath: string,
    commitHash?: string,
  ): Promise<Result<FileBlameResult, AppError>> {
    const containedPath = this.resolveContainedFilePath(repoPath, filePath);
    if (isErr(containedPath)) return containedPath;

    const args = ['blame', '--porcelain'];
    if (commitHash) {
      args.push(commitHash);
    }
    args.push('--', filePath);

    const res = await this.runner.run(args, { cwd: repoPath });
    if (isErr(res)) {
      return err(classifyGitError('git blame', res.error));
    }

    return ok({
      filePath,
      commitHash: commitHash ?? null,
      lines: parseGitBlamePorcelain(res.value.stdout),
    });
  }

  async getShelfEntries(repoPath: string): Promise<Result<ShelfEntry[], AppError>> {
    const res = await this.runner.run(['stash', 'list', '--format=%gd\t%gs\t%aI'], {
      cwd: repoPath,
    });
    if (isErr(res)) {
      return ok([]);
    }

    const lines = res.value.stdout
      .replace(/\r\n/g, '\n')
      .split('\n')
      .filter((line) => line.trim().length > 0);
    const entries: ShelfEntry[] = [];

    for (const line of lines.slice(0, 20)) {
      const [id, message, createdAt] = line.split('\t');
      if (!id) continue;

      const filesRes = await this.runner.run(['stash', 'show', '--name-status', '-z', id], {
        cwd: repoPath,
      });
      const files = !isErr(filesRes) ? this.parseNameStatusZ(filesRes.value.stdout) : [];

      entries.push({
        id,
        name: message ?? id,
        branchName: 'stash',
        createdAt: createdAt ?? new Date().toISOString(),
        files,
      });
    }

    return ok(entries);
  }

  async commitChanges(
    repoPath: string,
    input: CommitChangesInput,
  ): Promise<Result<string, AppError>> {
    if (input.paths.length > 0) {
      const addRes = await this.runner.run(['add', '-A', '--', ...input.paths], { cwd: repoPath });
      if (isErr(addRes)) return addRes;
    }

    const commitArgs = ['commit', '-m', input.message];
    if (input.amend) {
      commitArgs.push('--amend');
    }
    if (input.paths.length > 0) {
      commitArgs.push('--only', '--', ...input.paths);
    }

    const commitRes = await this.runner.run(commitArgs, { cwd: repoPath });
    if (isErr(commitRes)) return commitRes;

    const headRes = await this.runner.run(['rev-parse', 'HEAD'], { cwd: repoPath });
    if (isErr(headRes)) return headRes;

    return ok(headRes.value.stdout.trim());
  }

  async checkout(
    repoPath: string,
    input: CheckoutInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (input.kind === 'commit') {
      const res = await this.runner.run(['checkout', '--detach', input.target], { cwd: repoPath });
      if (isErr(res)) return err(classifyGitError('checkout', res.error));
      return ok({ summary: `Checked out commit ${input.target.slice(0, 7)} (detached HEAD)` });
    }

    if (input.kind === 'remote-branch') {
      const slashIndex = input.target.indexOf('/');
      const localName = slashIndex > 0 ? input.target.slice(slashIndex + 1) : input.target;
      const verifyLocal = await this.runner.run(
        ['rev-parse', '--verify', '--quiet', `refs/heads/${localName}`],
        { cwd: repoPath },
      );
      if (!isErr(verifyLocal)) {
        const checkoutExisting = await this.runner.run(['checkout', localName], { cwd: repoPath });
        if (isErr(checkoutExisting)) {
          return err(classifyGitError('checkout', checkoutExisting.error));
        }
        return ok({ summary: `Switched to branch ${localName}` });
      }

      const trackRes = await this.runner.run(['checkout', '--track', input.target], {
        cwd: repoPath,
      });
      if (isErr(trackRes)) return err(classifyGitError('checkout', trackRes.error));
      return ok({ summary: `Checked out tracking branch ${localName}` });
    }

    const res = await this.runner.run(['checkout', input.target], { cwd: repoPath });
    if (isErr(res)) return err(classifyGitError('checkout', res.error));
    return ok({ summary: `Switched to branch ${input.target}` });
  }

  async createBranch(
    repoPath: string,
    input: CreateBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const args = input.checkout ? ['checkout', '-b', input.name] : ['branch', input.name];
    if (input.startPoint) {
      args.push(input.startPoint);
    }

    const res = await this.runner.run(args, { cwd: repoPath });
    if (isErr(res)) return err(classifyGitError('createBranch', res.error));
    return ok({
      summary: input.checkout
        ? `Created and checked out branch ${input.name}`
        : `Created branch ${input.name}`,
    });
  }

  async deleteBranch(
    repoPath: string,
    input: DeleteBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const res = await this.runner.run(['branch', input.force ? '-D' : '-d', input.name], {
      cwd: repoPath,
    });
    if (isErr(res)) {
      return err(classifyGitError('deleteBranch', res.error, { branchName: input.name }));
    }
    return ok({ summary: `Deleted branch ${input.name}` });
  }

  async mergeBranch(
    repoPath: string,
    input: MergeBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const args = ['merge', '--no-edit'];
    if (input.noFastForward) {
      args.push('--no-ff');
    }
    args.push(input.sourceBranch);

    const res = await this.runner.run(args, { cwd: repoPath });
    if (isErr(res)) return err(classifyGitError('merge', res.error));
    return ok({ summary: `Merged ${input.sourceBranch}` });
  }

  async rebaseBranch(
    repoPath: string,
    input: RebaseBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const res = await this.runner.run(['rebase', input.ontoBranch], { cwd: repoPath });
    if (isErr(res)) return err(classifyGitError('rebase', res.error));
    return ok({ summary: `Rebased onto ${input.ontoBranch}` });
  }

  async cherryPickCommit(
    repoPath: string,
    input: CherryPickInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const res = await this.runner.run(['cherry-pick', input.commitHash], { cwd: repoPath });
    if (isErr(res)) return err(classifyGitError('cherry-pick', res.error));
    return ok({ summary: `Cherry-picked ${input.commitHash.slice(0, 7)}` });
  }

  async abortOperation(
    repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const res = await this.runner.run([operation, '--abort'], { cwd: repoPath });
    if (isErr(res)) return err(classifyGitError(`abort ${operation}`, res.error));
    return ok({ summary: `Aborted ${operation}` });
  }

  async continueOperation(
    repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const res = await this.runner.run([operation, '--continue'], { cwd: repoPath });
    if (isErr(res)) return err(classifyGitError(`continue ${operation}`, res.error));
    return ok({ summary: `Continued ${operation}` });
  }

  async skipOperation(
    repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (operation === 'merge') {
      return err(validationError('Skip is only supported for rebase and cherry-pick operations'));
    }
    const res = await this.runner.run([operation, '--skip'], { cwd: repoPath });
    if (isErr(res)) return err(classifyGitError(`skip ${operation}`, res.error));
    return ok({ summary: `Skipped current ${operation} commit` });
  }

  async getInteractiveRebasePlan(
    repoPath: string,
    baseCommit: string | null,
  ): Promise<Result<InteractiveRebasePlan, AppError>> {
    if (baseCommit !== null && baseCommit.trim().startsWith('-')) {
      return err(validationError('Base commit reference must not start with "-"'));
    }

    const infoRes = await this.getRepositoryInfo(repoPath);
    if (isErr(infoRes)) return infoRes;

    const range = baseCommit ? `${baseCommit.trim()}..HEAD` : 'HEAD';
    const logRes = await this.runner.run(
      ['log', '--reverse', '--no-merges', `--format=${GIT_LOG_FORMAT}`, range],
      { cwd: repoPath },
    );
    if (isErr(logRes)) {
      return err(classifyGitError('load interactive rebase plan', logRes.error));
    }

    const commits = parseGitLog(logRes.value.stdout);
    if (commits.length === 0) {
      return err(validationError('No commits available to rebase in the selected range'));
    }

    const entries: InteractiveRebaseEntry[] = commits.map((c) => ({
      hash: c.hash,
      shortHash: c.shortHash,
      subject: c.subject,
      body: c.body,
      authorName: c.authorName,
      authoredAt: c.authoredAt,
      action: 'pick',
    }));

    return ok({
      baseCommit: baseCommit ? baseCommit.trim() : null,
      branchName: infoRes.value.currentBranch,
      entries,
    });
  }

  async executeInteractiveRebase(
    repoPath: string,
    input: ExecuteInteractiveRebaseInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (input.baseCommit !== null && input.baseCommit.trim().startsWith('-')) {
      return err(validationError('Base commit reference must not start with "-"'));
    }

    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-rebase-'));
    try {
      const todoPath = join(tempDir, 'plan.todo');
      const messagesPath = join(tempDir, 'messages.json');
      const seqEditorPath = join(tempDir, 'seq-editor.cjs');
      const msgEditorPath = join(tempDir, 'msg-editor.cjs');

      await writeFile(todoPath, input.todoContent, 'utf8');
      await writeFile(
        messagesPath,
        JSON.stringify({ index: 0, queue: input.messageQueue }),
        'utf8',
      );
      await writeFile(
        seqEditorPath,
        [
          "const fs = require('node:fs');",
          'const target = process.argv[2];',
          'const planPath = process.env.GITANVIL_REBASE_TODO;',
          'if (!target || !planPath) process.exit(1);',
          "fs.writeFileSync(target, fs.readFileSync(planPath, 'utf8'), 'utf8');",
          '',
        ].join('\n'),
        'utf8',
      );
      await writeFile(
        msgEditorPath,
        [
          "const fs = require('node:fs');",
          'const target = process.argv[2];',
          'const queuePath = process.env.GITANVIL_REBASE_MESSAGES;',
          'if (!target || !queuePath) process.exit(0);',
          "const state = JSON.parse(fs.readFileSync(queuePath, 'utf8'));",
          'if (state.index < state.queue.length) {',
          '  const msg = state.queue[state.index];',
          '  state.index += 1;',
          "  fs.writeFileSync(queuePath, JSON.stringify(state), 'utf8');",
          "  if (typeof msg === 'string' && msg.trim().length > 0) {",
          "    fs.writeFileSync(target, msg.endsWith('\\n') ? msg : msg + '\\n', 'utf8');",
          '  }',
          '}',
          '',
        ].join('\n'),
        'utf8',
      );

      const nodeExec = this.toGitBashExecutablePath(process.execPath);
      const seqScript = this.toGitBashExecutablePath(seqEditorPath);
      const msgScript = this.toGitBashExecutablePath(msgEditorPath);
      const seqCmd = `${this.quotePosixArg(nodeExec)} ${this.quotePosixArg(seqScript)}`;
      const msgCmd = `${this.quotePosixArg(nodeExec)} ${this.quotePosixArg(msgScript)}`;

      const rebaseArgs = ['rebase', '-i', input.baseCommit ? input.baseCommit.trim() : '--root'];
      const res = await this.runner.run(rebaseArgs, {
        cwd: repoPath,
        env: {
          ELECTRON_RUN_AS_NODE: '1',
          GITANVIL_REBASE_TODO: todoPath,
          GITANVIL_REBASE_MESSAGES: messagesPath,
          GIT_SEQUENCE_EDITOR: seqCmd,
          GIT_EDITOR: msgCmd,
        },
      });

      if (isErr(res)) {
        return err(classifyGitError('interactive rebase', res.error));
      }

      const activeOp = await this.detectActiveOperation(repoPath);
      if (activeOp === 'rebase') {
        return ok({
          summary: 'Interactive rebase paused for edit — use Continue, Skip, or Abort',
        });
      }

      return ok({
        summary: `Completed interactive rebase (${input.entries.length} commit(s))`,
      });
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  }

  async getConflictDetails(
    repoPath: string,
    filePath: string,
  ): Promise<Result<ConflictFileDetails, AppError>> {
    const containedPath = this.resolveContainedFilePath(repoPath, filePath);
    if (isErr(containedPath)) return containedPath;

    const stages = await this.readUnmergedStages(repoPath, filePath);
    if (isErr(stages)) return stages;

    if (stages.value.size === 0) {
      return err(validationError(`File is not in a conflicted state: ${filePath}`));
    }

    const posixPath = filePath.replace(/\\/g, '/');
    const [baseBuf, oursBuf, theirsBuf, workingBuf, activeOperation] = await Promise.all([
      stages.value.has(1) ? this.readStageBlob(repoPath, 1, posixPath) : Promise.resolve(null),
      stages.value.has(2) ? this.readStageBlob(repoPath, 2, posixPath) : Promise.resolve(null),
      stages.value.has(3) ? this.readStageBlob(repoPath, 3, posixPath) : Promise.resolve(null),
      this.readOptionalFileBuffer(containedPath.value),
      this.detectActiveOperation(repoPath),
    ]);

    const has2 = stages.value.has(2);
    const has3 = stages.value.has(3);
    const defaultOursLabel =
      activeOperation === 'rebase' ? 'Yours (Upstream / Onto)' : 'Yours (Current / HEAD)';
    const defaultTheirsLabel =
      activeOperation === 'rebase' ? 'Theirs (Replayed Commit)' : 'Theirs (Incoming)';

    const isBinary = [baseBuf, oursBuf, theirsBuf, workingBuf].some(
      (buf) => buf !== null && this.isBinaryBuffer(buf),
    );
    if (isBinary) {
      return ok({
        filePath,
        kind: 'binary',
        isBinary: true,
        eol: '\n',
        baseContent: null,
        oursContent: null,
        theirsContent: null,
        workingContent: null,
        oursLabel: defaultOursLabel,
        theirsLabel: defaultTheirsLabel,
        segments: [],
      });
    }

    let kind: ConflictKind = 'content';
    if (!has2 && has3) kind = 'deleted-by-us';
    else if (has2 && !has3) kind = 'deleted-by-them';
    else if (!has2 && !has3) kind = 'both-deleted';

    const baseContent = baseBuf !== null ? baseBuf.toString('utf8') : null;
    const oursContent = oursBuf !== null ? oursBuf.toString('utf8') : null;
    const theirsContent = theirsBuf !== null ? theirsBuf.toString('utf8') : null;
    const workingContent = workingBuf !== null ? workingBuf.toString('utf8') : null;

    const eolSource = workingContent ?? oursContent ?? theirsContent ?? baseContent ?? '';
    const eol = detectLineEnding(eolSource);

    let oursLabel = defaultOursLabel;
    let theirsLabel = defaultTheirsLabel;
    let segments: ConflictSegment[] = [];

    if (workingContent !== null) {
      const parsed = parseConflictMarkers(workingContent);
      if (parsed.oursLabel) oursLabel = parsed.oursLabel;
      if (parsed.theirsLabel) theirsLabel = parsed.theirsLabel;
      segments = parsed.segments;
    }

    const hasConflictSegments = segments.some((s) => s.kind === 'conflict');
    if (
      !hasConflictSegments &&
      (kind !== 'content' || oursContent !== null || theirsContent !== null)
    ) {
      if (kind !== 'content') {
        segments = [
          {
            kind: 'conflict',
            id: 0,
            oursLabel,
            theirsLabel,
            baseLines: baseContent !== null ? baseContent.replace(/\r\n/g, '\n').split('\n') : null,
            oursLines: oursContent !== null ? oursContent.replace(/\r\n/g, '\n').split('\n') : [],
            theirsLines:
              theirsContent !== null ? theirsContent.replace(/\r\n/g, '\n').split('\n') : [],
          },
        ];
      }
    }

    return ok({
      filePath,
      kind,
      isBinary: false,
      eol,
      baseContent,
      oursContent,
      theirsContent,
      workingContent,
      oursLabel,
      theirsLabel,
      segments,
    });
  }

  async resolveConflict(
    repoPath: string,
    input: ResolveConflictInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const containedPath = this.resolveContainedFilePath(repoPath, input.filePath);
    if (isErr(containedPath)) return containedPath;

    if (input.resolutionMode === 'delete') {
      const rmRes = await this.runner.run(['rm', '-f', '--', input.filePath], { cwd: repoPath });
      if (isErr(rmRes)) {
        return err(classifyGitError('resolve conflict (delete)', rmRes.error));
      }
      return ok({ summary: `Resolved conflict by deleting ${input.filePath}` });
    }

    if (input.resolutionMode === 'ours' || input.resolutionMode === 'theirs') {
      const stages = await this.readUnmergedStages(repoPath, input.filePath);
      if (isErr(stages)) return stages;

      const targetStage = input.resolutionMode === 'ours' ? 2 : 3;
      if (!stages.value.has(targetStage)) {
        const rmRes = await this.runner.run(['rm', '-f', '--', input.filePath], { cwd: repoPath });
        if (isErr(rmRes)) {
          return err(classifyGitError(`resolve conflict (${input.resolutionMode})`, rmRes.error));
        }
        return ok({
          summary: `Resolved ${input.filePath} using ${input.resolutionMode} (deleted)`,
        });
      }

      const checkoutRes = await this.runner.run(
        ['checkout', `--${input.resolutionMode}`, '--', input.filePath],
        { cwd: repoPath },
      );
      if (isErr(checkoutRes)) {
        return err(
          classifyGitError(`resolve conflict (${input.resolutionMode})`, checkoutRes.error),
        );
      }

      const addRes = await this.runner.run(['add', '--', input.filePath], { cwd: repoPath });
      if (isErr(addRes)) {
        return err(classifyGitError('stage resolved file', addRes.error));
      }
      return ok({ summary: `Resolved ${input.filePath} using ${input.resolutionMode}` });
    }

    const existingBuf = await this.readOptionalFileBuffer(containedPath.value);
    const eol =
      existingBuf !== null ? detectLineEnding(existingBuf.toString('utf8')) : (input.eol ?? '\n');
    const contentToWrite = restoreLineEndings(input.resolvedContent ?? '', eol);
    await writeFile(containedPath.value, contentToWrite, 'utf8');

    const addRes = await this.runner.run(['add', '--', input.filePath], { cwd: repoPath });
    if (isErr(addRes)) {
      return err(classifyGitError('stage resolved file', addRes.error));
    }
    return ok({ summary: `Marked ${input.filePath} as resolved` });
  }

  async fetch(
    repoPath: string,
    input: FetchInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const args = ['fetch', '--progress'];
    if (input.prune) {
      args.push('--prune');
    }
    if (input.remote) {
      args.push(input.remote);
    } else {
      args.push('--all');
    }

    const res = await this.runRemoteSync(
      repoPath,
      'fetch',
      args,
      'Connecting to remote...',
      onProgress,
    );
    if (isErr(res)) return res;
    return ok({
      summary: input.remote ? `Fetched from ${input.remote}` : 'Fetched all remotes',
    });
  }

  async pull(
    repoPath: string,
    input: PullInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const args = ['pull', '--progress'];
    if (input.strategy === 'rebase') {
      args.push('--rebase');
    } else if (input.strategy === 'ff-only') {
      args.push('--ff-only');
    } else {
      args.push('--no-rebase', '--no-edit');
    }

    if (input.remote) {
      args.push(input.remote);
      if (input.branch) {
        args.push(input.branch);
      }
    }

    const res = await this.runRemoteSync(
      repoPath,
      'pull',
      args,
      'Pulling remote changes...',
      onProgress,
    );
    if (isErr(res)) return res;
    return ok({
      summary:
        input.strategy === 'rebase' ? 'Pulled and rebased onto remote' : 'Pulled remote changes',
    });
  }

  async push(
    repoPath: string,
    input: PushInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const args = ['push', '--progress'];
    if (input.setUpstream) {
      args.push('-u');
    }
    if (input.forceWithLease) {
      args.push('--force-with-lease');
    }

    if (input.setUpstream) {
      const infoRes = await this.getRepositoryInfo(repoPath);
      const remoteName =
        input.remote ?? (isErr(infoRes) ? 'origin' : (infoRes.value.remotes?.[0] ?? 'origin'));
      const branchName =
        input.branch ?? (isErr(infoRes) ? undefined : (infoRes.value.currentBranch ?? undefined));
      args.push(remoteName);
      if (branchName) {
        args.push(branchName);
      }
    } else if (input.remote) {
      args.push(input.remote);
      if (input.branch) {
        args.push(input.branch);
      }
    }

    const res = await this.runRemoteSync(
      repoPath,
      'push',
      args,
      'Pushing commits to remote...',
      onProgress,
    );
    if (isErr(res)) return res;
    return ok({
      summary: input.forceWithLease ? 'Force-pushed (--force-with-lease)' : 'Pushed to remote',
    });
  }

  async createShelf(
    repoPath: string,
    input: CreateShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const args = ['stash', 'push'];
    if (input.includeUntracked) {
      args.push('-u');
    }
    args.push('-m', input.name);
    if (input.paths && input.paths.length > 0) {
      args.push('--', ...input.paths);
    }

    const res = await this.runner.run(args, { cwd: repoPath });
    if (isErr(res)) {
      return err(classifyGitError('shelve', res.error));
    }
    if (/No local changes to save/i.test(res.value.stdout)) {
      return err(validationError('No local changes to shelve'));
    }
    return ok({ summary: `Shelved "${input.name}"` });
  }

  async applyShelf(
    repoPath: string,
    input: ApplyShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const subcommand = input.pop ? 'pop' : 'apply';
    const res = await this.runner.run(['stash', subcommand, input.shelfId], { cwd: repoPath });
    if (isErr(res)) {
      return err(classifyGitError(input.pop ? 'pop shelf' : 'apply shelf', res.error));
    }
    return ok({
      summary: input.pop ? `Popped ${input.shelfId}` : `Applied ${input.shelfId}`,
    });
  }

  async dropShelf(
    repoPath: string,
    input: DropShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const res = await this.runner.run(['stash', 'drop', input.shelfId], { cwd: repoPath });
    if (isErr(res)) {
      return err(classifyGitError('drop shelf', res.error));
    }
    return ok({ summary: `Dropped ${input.shelfId}` });
  }

  async applyPatch(
    repoPath: string,
    input: ApplyPatchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const contained = this.resolveContainedFilePath(repoPath, input.filePath);
    if (isErr(contained)) return contained;

    const args = ['apply'];
    if (input.cached) args.push('--cached');
    if (input.reverse) args.push('--reverse');
    args.push('--recount', '--whitespace=nowarn', '-');

    const res = await this.runner.runWithStdin(args, { cwd: repoPath }, input.patch);
    if (isErr(res)) {
      return err(classifyGitError('apply hunk patch', res.error));
    }

    const verb = input.reverse ? (input.cached ? 'Unstaged' : 'Reverted') : 'Staged';
    return ok({ summary: `${verb} changes in ${input.filePath}` });
  }

  async listSubmodules(repoPath: string): Promise<Result<SubmoduleInfo[], AppError>> {
    const statusRes = await this.runner.run(['submodule', 'status'], { cwd: repoPath });
    if (isErr(statusRes)) {
      return err(classifyGitError('list submodules', statusRes.error));
    }

    const configRes = await this.runner.run(
      ['config', '--file', '.gitmodules', '--get-regexp', '^submodule\\.'],
      { cwd: repoPath },
    );
    const gitmodulesConfig = isErr(configRes) ? undefined : configRes.value.stdout;
    return ok(parseGitSubmoduleStatus(statusRes.value.stdout, gitmodulesConfig));
  }

  async initSubmodule(
    repoPath: string,
    input: InitSubmoduleInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (input.path !== undefined) {
      const contained = this.resolveContainedFilePath(repoPath, input.path);
      if (isErr(contained)) return contained;
    }

    const args =
      input.path !== undefined ? ['submodule', 'init', '--', input.path] : ['submodule', 'init'];
    const res = await this.runner.run(args, { cwd: repoPath });
    if (isErr(res)) {
      return err(classifyGitError('init submodule', res.error));
    }

    return ok({
      summary: input.path ? `Initialized submodule ${input.path}` : 'Initialized all submodules',
    });
  }

  async updateSubmodule(
    repoPath: string,
    input: UpdateSubmoduleInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (input.path !== undefined) {
      const contained = this.resolveContainedFilePath(repoPath, input.path);
      if (isErr(contained)) return contained;
    }

    const args = ['submodule', 'update'];
    if (input.init) args.push('--init');
    if (input.recursive) args.push('--recursive');
    if (input.path !== undefined) {
      args.push('--', input.path);
    }

    const res = await this.runner.run(args, { cwd: repoPath });
    if (isErr(res)) {
      return err(classifyGitError('update submodule', res.error));
    }

    return ok({
      summary: input.path ? `Updated submodule ${input.path}` : 'Updated submodules',
    });
  }

  async listWorktrees(repoPath: string): Promise<Result<WorktreeInfo[], AppError>> {
    const [listRes, topRes] = await Promise.all([
      this.runner.run(['worktree', 'list', '--porcelain'], { cwd: repoPath }),
      this.runner.run(['rev-parse', '--show-toplevel'], { cwd: repoPath }),
    ]);

    if (isErr(listRes)) {
      return err(classifyGitError('list worktrees', listRes.error));
    }

    const currentRoot = !isErr(topRes) ? topRes.value.stdout.trim() : resolve(repoPath);
    return ok(parseGitWorktrees(listRes.value.stdout, currentRoot, process.platform === 'win32'));
  }

  async addWorktree(
    repoPath: string,
    input: AddWorktreeInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const targetPath = resolve(repoPath, input.path);
    const args = ['worktree', 'add'];
    if (input.detach) {
      args.push('--detach');
    } else if (input.newBranch) {
      args.push('-b', input.newBranch);
    }
    args.push(targetPath);
    if (input.branch) {
      args.push(input.branch);
    }

    const res = await this.runner.run(args, { cwd: repoPath });
    if (isErr(res)) {
      return err(classifyGitError('add worktree', res.error));
    }

    return ok({ summary: `Added worktree at ${targetPath}` });
  }

  async removeWorktree(
    repoPath: string,
    input: RemoveWorktreeInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const args = ['worktree', 'remove'];
    if (input.force) {
      args.push('--force');
    }
    args.push('--', input.worktreePath);

    const res = await this.runner.run(args, { cwd: repoPath });
    if (isErr(res)) {
      return err(classifyGitError('remove worktree', res.error));
    }

    return ok({ summary: `Removed worktree ${input.worktreePath}` });
  }

  private async runRemoteSync(
    repoPath: string,
    operation: RemoteSyncOperation,
    args: readonly string[],
    initialPhase: string,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<void, AppError>> {
    onProgress?.({
      repoPath,
      operation,
      phase: initialPhase,
      percent: null,
      finished: false,
    });

    try {
      const res = await this.runner.runWithProgress(args, { cwd: repoPath }, (line) => {
        const parsed = parseGitProgressLine(line);
        if (parsed) {
          onProgress?.({
            repoPath,
            operation,
            phase: parsed.phase,
            percent: parsed.percent,
            finished: false,
          });
        }
      });

      if (isErr(res)) {
        return err(classifyGitError(operation, res.error));
      }
      return ok(undefined);
    } finally {
      onProgress?.({
        repoPath,
        operation,
        phase: `Finished ${operation}`,
        percent: 100,
        finished: true,
      });
    }
  }

  private async listRemotes(repoPath: string): Promise<string[]> {
    const res = await this.runner.run(['remote'], { cwd: repoPath });
    if (isErr(res)) return [];
    return res.value.stdout
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((r) => r.trim())
      .filter((r) => r.length > 0);
  }

  private async detectActiveOperation(repoPath: string): Promise<ActiveGitOperation | null> {
    const gitPathsRes = await this.runner.run(
      [
        'rev-parse',
        '--git-path',
        'MERGE_HEAD',
        '--git-path',
        'rebase-merge',
        '--git-path',
        'rebase-apply',
        '--git-path',
        'CHERRY_PICK_HEAD',
      ],
      { cwd: repoPath },
    );
    if (isErr(gitPathsRes)) return null;

    const lines = gitPathsRes.value.stdout
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const [mergeHead, rebaseMerge, rebaseApply, cherryPickHead] = lines;
    const exists = async (candidate: string | undefined): Promise<boolean> => {
      if (!candidate) return false;
      try {
        await stat(resolve(repoPath, candidate));
        return true;
      } catch {
        return false;
      }
    };

    if ((await exists(rebaseMerge)) || (await exists(rebaseApply))) return 'rebase';
    if (await exists(cherryPickHead)) return 'cherry-pick';
    if (await exists(mergeHead)) return 'merge';
    return null;
  }

  private parseNameStatusZ(raw: string): FileChange[] {
    const tokens = raw.split('\0').filter((t) => t.length > 0);
    const files: FileChange[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const statusToken = tokens[i];
      if (!statusToken) continue;

      const code = statusToken[0] ?? 'M';
      if (code === 'R' || code === 'C') {
        const oldPath = tokens[i + 1] ?? null;
        const newPath = tokens[i + 2] ?? '';
        i += 2;
        if (!newPath) continue;
        files.push({
          path: newPath,
          oldPath,
          status: 'renamed',
          staged: true,
          unstaged: false,
          insertions: null,
          deletions: null,
        });
        continue;
      }

      const filePath = tokens[i + 1] ?? '';
      i += 1;
      if (!filePath) continue;

      let status: ChangeStatus = 'modified';
      if (code === 'A') status = 'added';
      else if (code === 'D') status = 'deleted';
      else if (code === 'U') status = 'conflicted';

      files.push({
        path: filePath,
        oldPath: null,
        status,
        staged: true,
        unstaged: false,
        insertions: null,
        deletions: null,
      });
    }

    return files;
  }

  private async readUnmergedStages(
    repoPath: string,
    filePath: string,
  ): Promise<Result<Set<number>, AppError>> {
    const res = await this.runner.run(['ls-files', '-u', '-z', '--', filePath], { cwd: repoPath });
    if (isErr(res)) return res;

    const stages = new Set<number>();
    const entries = res.value.stdout.split('\0').filter((e) => e.length > 0);
    for (const entry of entries) {
      const tabIdx = entry.indexOf('\t');
      const meta = tabIdx >= 0 ? entry.slice(0, tabIdx) : entry;
      const parts = meta.trim().split(/\s+/);
      const stageNum = Number(parts[2]);
      if (stageNum === 1 || stageNum === 2 || stageNum === 3) {
        stages.add(stageNum);
      }
    }
    return ok(stages);
  }

  private async readStageBlob(
    repoPath: string,
    stage: 1 | 2 | 3,
    posixPath: string,
  ): Promise<Buffer | null> {
    const res = await this.runner.runBuffer(['show', `:${stage}:${posixPath}`], { cwd: repoPath });
    return isErr(res) ? null : res.value;
  }

  private async readOptionalFileBuffer(absFilePath: string): Promise<Buffer | null> {
    try {
      return await readFile(absFilePath);
    } catch {
      return null;
    }
  }

  private isBinaryBuffer(buffer: Buffer): boolean {
    const sampleLen = Math.min(buffer.length, 8192);
    for (let i = 0; i < sampleLen; i++) {
      if (buffer[i] === 0) return true;
    }
    return false;
  }

  private toGitBashExecutablePath(filePath: string): string {
    return process.platform === 'win32' ? filePath.replace(/\\/g, '/') : filePath;
  }

  private quotePosixArg(value: string): string {
    return `'${value.replace(/'/g, `'\\''`)}'`;
  }

  private resolveContainedFilePath(repoPath: string, filePath: string): Result<string, AppError> {
    const absRepo = resolve(repoPath);
    const segments = filePath.split(/[\\/]/).filter((s) => s.length > 0);
    const absFile = resolve(absRepo, ...segments);

    if (absFile !== absRepo && !absFile.startsWith(absRepo + sep)) {
      return err(validationError(`File path escapes repository root: ${filePath}`));
    }
    return ok(absFile);
  }

  private async readUntrackedFileDiff(
    absFilePath: string,
    filePath: string,
  ): Promise<Result<FileDiff, AppError>> {
    try {
      const buffer = await readFile(absFilePath);
      const sampleLen = Math.min(buffer.length, 8192);
      for (let i = 0; i < sampleLen; i++) {
        if (buffer[i] === 0) {
          return ok({
            filePath,
            oldPath: null,
            status: 'untracked',
            isBinary: true,
            hunks: [],
            additions: 0,
            deletions: 0,
          });
        }
      }

      const normalized = buffer.toString('utf8').replace(/\r\n/g, '\n');
      if (normalized.length === 0) {
        return ok({
          filePath,
          oldPath: null,
          status: 'untracked',
          isBinary: false,
          hunks: [],
          additions: 0,
          deletions: 0,
        });
      }

      const content = normalized.endsWith('\n') ? normalized.slice(0, -1) : normalized;
      const rawLines = content.split('\n');
      const diffLines: DiffLine[] = rawLines.map((line, index) => ({
        kind: 'add',
        oldLineNumber: null,
        newLineNumber: index + 1,
        content: line,
      }));

      return ok({
        filePath,
        oldPath: null,
        status: 'untracked',
        isBinary: false,
        hunks: [
          {
            header: `@@ -0,0 +1,${rawLines.length} @@`,
            oldStart: 0,
            oldLines: 0,
            newStart: 1,
            newLines: rawLines.length,
            lines: diffLines,
            sideBySideRows: buildSideBySideRows(diffLines),
          },
        ],
        additions: rawLines.length,
        deletions: 0,
      });
    } catch (cause) {
      return err(validationError(`Unable to read untracked file: ${filePath}`, String(cause)));
    }
  }
}
