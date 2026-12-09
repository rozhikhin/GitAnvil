import type { Branch } from '@core/branches/domain/entities/Branch';
import type {
  InteractiveRebaseEntry,
  InteractiveRebasePlan,
  InteractiveRebaseStepInput,
} from '@core/branches/domain/entities/InteractiveRebase';
import type { ShelfEntry } from '@core/branches/domain/entities/ShelfEntry';
import type { Tag } from '@core/branches/domain/entities/Tag';
import type { ConflictFileDetails } from '@core/changes/domain/entities/ConflictFile';
import type { FileChange } from '@core/changes/domain/entities/FileChange';
import type { FileDiff } from '@core/changes/domain/entities/FileDiff';
import type { Commit, CommitDetails, CommitFilter } from '@core/history/domain/entities/Commit';
import type { BlameLine, FileBlameResult } from '@core/history/domain/entities/FileBlame';
import type {
  FileHistoryEntry,
  FileHistoryResult,
} from '@core/history/domain/entities/FileHistory';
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
  RemoveWorktreeInput,
  ResolveConflictInput,
  UpdateSubmoduleInput,
} from '@core/repository/domain/ports/GitRepositoryPort';
import { DEMO_REPO_NAME, DEMO_REPO_PATH } from '@core/repository/domain/value-objects/RepoPath';
import {
  branchNotMergedError,
  conflictError,
  nonFastForwardError,
  validationError,
  type AppError,
} from '@shared/kernel/errors';
import { err, ok, type Result } from '@shared/kernel/result';
import { parseGitDiff } from '@infra/git/parsers/GitDiffParser';
import {
  DEMO_BRANCHES,
  DEMO_COMMITS,
  DEMO_CONFLICT_FILES,
  DEMO_RAW_DIFFS,
  DEMO_REPOSITORY_INFO,
  DEMO_SHELF_ENTRIES,
  DEMO_TAGS,
  DEMO_WORKING_TREE_CHANGES,
} from './demoRepositoryData';

/**
 * Stateful in-memory GitRepositoryPort seeded with rich Demo workspace data.
 */
export class DemoRepositoryAdapter implements GitRepositoryPort {
  private repoInfo: RepositoryInfo = {
    ...DEMO_REPOSITORY_INFO,
    activeOperation: null,
    remotes: ['origin'],
  };
  private branches: Branch[] = DEMO_BRANCHES.map((b) => ({ ...b }));
  private tags: Tag[] = DEMO_TAGS.map((t) => ({ ...t }));
  private commits: Commit[] = DEMO_COMMITS.map((c) => ({ ...c, refs: [...c.refs] }));
  private workingTreeChanges: FileChange[] = DEMO_WORKING_TREE_CHANGES.map((f) => ({ ...f }));
  private shelfEntries: ShelfEntry[] = DEMO_SHELF_ENTRIES.map((s) => ({
    ...s,
    files: [...s.files],
  }));
  private commitCounter = 1;
  private shelfCounter = 3;
  private activeOperation: ActiveGitOperation | null = null;
  private conflictedFiles = new Map<string, ConflictFileDetails>();
  private preConflictWorkingTree: FileChange[] | null = null;
  private pendingMergeSource: string | null = null;
  private pendingRebaseRemaining: InteractiveRebaseStepInput[] | null = null;
  private pendingRebaseCurrentBaseHash: string | null = null;
  private preRebaseHeadHash: string | null = null;
  private submodules: SubmoduleInfo[] = [
    {
      name: 'design-tokens',
      path: 'libs/design-tokens',
      url: 'https://github.com/gitanvil/design-tokens.git',
      commitHash: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
      shortHash: 'a1b2c3d',
      state: 'clean',
      describe: 'v1.2.0',
    },
    {
      name: 'git-fixtures',
      path: 'libs/git-fixtures',
      url: 'https://github.com/gitanvil/git-fixtures.git',
      commitHash: 'b2c3d4e5f60718293a4b5c6d7e8f901234567890',
      shortHash: 'b2c3d4e',
      state: 'uninitialized',
      describe: null,
    },
  ];
  private worktrees: Omit<WorktreeInfo, 'isCurrent'>[] = [
    {
      path: DEMO_REPO_PATH,
      name: DEMO_REPO_NAME,
      headCommitHash: DEMO_REPOSITORY_INFO.headCommitHash,
      shortHash: DEMO_REPOSITORY_INFO.headCommitHash?.slice(0, 7) ?? null,
      branch: DEMO_REPOSITORY_INFO.currentBranch,
      isBare: false,
      isDetached: false,
      isMain: true,
      isLocked: false,
      lockReason: null,
      isPrunable: false,
      prunableReason: null,
    },
    {
      path: 'demo://gitanvil-wt-release',
      name: 'gitanvil-wt-release',
      headCommitHash: 'e8b2d3c4a5b60718293a4b5c6d7e8f9012345678',
      shortHash: 'e8b2d3c',
      branch: 'release/0.2',
      isBare: false,
      isDetached: false,
      isMain: false,
      isLocked: false,
      lockReason: null,
      isPrunable: false,
      prunableReason: null,
    },
  ];

  async isValidRepository(_repoPath: string): Promise<Result<boolean, AppError>> {
    return ok(true);
  }

  async getRepositoryInfo(repoPath: string): Promise<Result<RepositoryInfo, AppError>> {
    const linkedWt = this.worktrees.find((wt) => !wt.isMain && wt.path === repoPath);
    if (linkedWt) {
      return ok({
        id: linkedWt.path,
        name: `${DEMO_REPO_NAME} (${linkedWt.name})`,
        path: linkedWt.path,
        isDemo: true,
        currentBranch: linkedWt.isDetached ? null : linkedWt.branch,
        headCommitHash: linkedWt.headCommitHash,
        isDetachedHead: linkedWt.isDetached,
        ahead: 0,
        behind: 0,
        activeOperation: null,
        remotes: [...(this.repoInfo.remotes ?? ['origin'])],
      });
    }

    const openedSubmodule = this.submodules.find((s) => repoPath === `${DEMO_REPO_PATH}/${s.path}`);
    if (openedSubmodule) {
      return ok({
        id: repoPath,
        name: openedSubmodule.name,
        path: repoPath,
        isDemo: true,
        currentBranch: 'main',
        headCommitHash: openedSubmodule.commitHash,
        isDetachedHead: false,
        ahead: 0,
        behind: 0,
        activeOperation: null,
        remotes: ['origin'],
      });
    }

    return ok({
      ...this.repoInfo,
      activeOperation: this.activeOperation,
      remotes: [...(this.repoInfo.remotes ?? ['origin'])],
    });
  }

  async getBranches(repoPath: string): Promise<Result<Branch[], AppError>> {
    const linkedWt = this.worktrees.find((wt) => !wt.isMain && wt.path === repoPath);
    if (linkedWt) {
      const mapped = this.branches.map((b) => ({
        ...b,
        isHead: !linkedWt.isDetached && b.kind === 'local' && b.name === linkedWt.branch,
      }));
      if (
        !linkedWt.isDetached &&
        linkedWt.branch &&
        !mapped.some((b) => b.kind === 'local' && b.name === linkedWt.branch)
      ) {
        mapped.unshift({
          name: linkedWt.branch,
          fullName: `refs/heads/${linkedWt.branch}`,
          kind: 'local',
          isHead: true,
          upstream: null,
          ahead: 0,
          behind: 0,
          lastCommitHash: linkedWt.shortHash ?? 'e8b2d3c',
          isFavorite: false,
        });
      }
      return ok(mapped);
    }
    return ok(this.branches.map((b) => ({ ...b })));
  }

  async getTags(_repoPath: string): Promise<Result<Tag[], AppError>> {
    return ok(this.tags.map((t) => ({ ...t })));
  }

  async getCommitLog(
    _repoPath: string,
    filter?: CommitFilter,
  ): Promise<Result<Commit[], AppError>> {
    let list = [...this.commits];

    if (filter?.branch && filter.branch.trim().length > 0) {
      const targetBranch = filter.branch.trim();
      const reachable = this.collectReachableHashes(targetBranch);
      if (reachable !== null) {
        list = list.filter((c) => reachable.has(c.hash));
      }
    }

    if (filter?.author && filter.author.trim().length > 0) {
      const author = filter.author.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.authorName.toLowerCase().includes(author) ||
          c.authorEmail.toLowerCase().includes(author),
      );
    }

    if (filter?.query && filter.query.trim().length > 0) {
      const q = filter.query.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.hash.toLowerCase().includes(q) ||
          c.subject.toLowerCase().includes(q) ||
          c.body.toLowerCase().includes(q) ||
          c.authorName.toLowerCase().includes(q),
      );
    }

    const skip = Math.max(0, filter?.skip ?? 0);
    const limit = filter?.limit ?? 200;
    return ok(list.slice(skip, skip + limit));
  }

  async getCommitDetails(
    _repoPath: string,
    commitHash: string,
  ): Promise<Result<CommitDetails, AppError>> {
    const commit = this.commits.find((c) => c.hash === commitHash || c.shortHash === commitHash);
    if (!commit) {
      return err(validationError(`Demo commit not found: ${commitHash}`));
    }

    return ok({
      commit,
      changedFiles: [
        {
          path: 'src/core/history/domain/services/DagLayoutService.ts',
          oldPath: null,
          status: 'modified',
          staged: true,
          unstaged: false,
          insertions: 18,
          deletions: 4,
        },
        {
          path: 'tests/unit/core/DagLayoutService.spec.ts',
          oldPath: null,
          status: 'modified',
          staged: true,
          unstaged: false,
          insertions: 12,
          deletions: 0,
        },
      ],
    });
  }

  async getWorkingTreeChanges(_repoPath: string): Promise<Result<FileChange[], AppError>> {
    return ok(this.workingTreeChanges.map((c) => ({ ...c })));
  }

  async getFileDiff(
    _repoPath: string,
    filePath: string,
    options?: GetFileDiffOptions,
  ): Promise<Result<FileDiff, AppError>> {
    const contextLabel = options?.stashRef
      ? `shelf ${options.stashRef}`
      : options?.commitHash
        ? `commit ${options.commitHash.slice(0, 7)}`
        : 'working tree';
    const rawDiff =
      DEMO_RAW_DIFFS[filePath] ??
      `diff --git a/${filePath} b/${filePath}\n--- a/${filePath}\n+++ b/${filePath}\n@@ -1,3 +1,4 @@\n // File: ${filePath}\n+// Modified in ${contextLabel}\n export const updated = true;`;

    const matchingChange = this.workingTreeChanges.find((f) => f.path === filePath);
    if (options?.scope === 'staged' && matchingChange && !matchingChange.staged) {
      return ok({
        filePath,
        oldPath: null,
        status: matchingChange.status,
        isBinary: false,
        hunks: [],
        additions: 0,
        deletions: 0,
      });
    }
    return ok(parseGitDiff(filePath, rawDiff, matchingChange?.status ?? 'modified'));
  }

  async getFileHistory(
    _repoPath: string,
    filePath: string,
    limit = 100,
  ): Promise<Result<FileHistoryResult, AppError>> {
    const slice = this.commits.slice(0, Math.min(limit, 6));
    const entries: FileHistoryEntry[] = slice.map((commit, idx) => ({
      commit,
      pathAtCommit: filePath,
      previousPath: null,
      status: idx === slice.length - 1 ? 'added' : 'modified',
    }));
    return ok({ filePath, entries });
  }

  async getFileBlame(
    _repoPath: string,
    filePath: string,
    commitHash?: string,
  ): Promise<Result<FileBlameResult, AppError>> {
    const c1 = this.commits[0];
    const c2 = this.commits[1] ?? c1;
    const c3 = this.commits[2] ?? c2;
    const sampleSource = [
      `// File: ${filePath}`,
      `import { createAppContainer } from '@main/container';`,
      '',
      'export function inspectRevision(hash: string): string {',
      '  const short = hash.slice(0, 7);',
      '  return `Revision ${short}`;',
      '}',
      '',
      'export const DEMO_BLAME_READY = true;',
    ];

    const lines: BlameLine[] = sampleSource.map((content, idx) => {
      const commit = idx < 3 ? c3 : idx < 7 ? c2 : c1;
      const hash = commit?.hash ?? 'f9a1c2d3e4b5061728394a5b6c7d8e9f01234567';
      return {
        lineNumber: idx + 1,
        originalLineNumber: idx + 1,
        commitHash: hash,
        shortHash: hash.slice(0, 7),
        authorName: commit?.authorName ?? 'Alex Mercer',
        authorEmail: commit?.authorEmail ?? 'alex@gitanvil.dev',
        authoredAt: commit?.authoredAt ?? '2026-12-09T12:00:00Z',
        summary: commit?.subject ?? 'feat: demo commit',
        content,
        isUncommitted: false,
      };
    });

    return ok({
      filePath,
      commitHash: commitHash ?? null,
      lines,
    });
  }

  async getShelfEntries(_repoPath: string): Promise<Result<ShelfEntry[], AppError>> {
    return ok(this.shelfEntries.map((s) => ({ ...s, files: [...s.files] })));
  }

  async commitChanges(
    _repoPath: string,
    input: CommitChangesInput,
  ): Promise<Result<string, AppError>> {
    const lines = input.message.trim().split('\n');
    const subject = (lines[0] ?? '').trim();
    const body = lines.slice(1).join('\n').trim();
    const committedSet = new Set(input.paths);

    if (input.amend && this.commits.length > 0) {
      const head = this.commits[0]!;
      this.commits[0] = {
        ...head,
        authoredAt: new Date().toISOString(),
        subject,
        body,
      };
      this.workingTreeChanges = this.workingTreeChanges.filter((f) => !committedSet.has(f.path));
      return ok(head.hash);
    }

    const prevHead = this.repoInfo.headCommitHash ?? this.commits[0]?.hash;
    const newHash = this.nextDemoHash();

    const currentBranchName = this.repoInfo.currentBranch;
    const newCommit: Commit = {
      hash: newHash,
      shortHash: newHash.slice(0, 7),
      parentHashes: prevHead ? [prevHead] : [],
      authorName: 'You (Demo User)',
      authorEmail: 'you@gitanvil.dev',
      authoredAt: new Date().toISOString(),
      subject,
      body,
      refs: [],
    };

    this.commits = [newCommit, ...this.commits];
    this.moveHeadPointer(newHash, currentBranchName, this.repoInfo.isDetachedHead);
    this.repoInfo = {
      ...this.repoInfo,
      ahead: this.repoInfo.ahead + 1,
    };

    this.workingTreeChanges = this.workingTreeChanges.filter((f) => !committedSet.has(f.path));

    return ok(newHash);
  }

  async checkout(
    _repoPath: string,
    input: CheckoutInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (input.kind === 'commit') {
      const targetCommit = this.findCommitByHashOrPrefix(input.target);
      if (!targetCommit) {
        return err(validationError(`Demo commit not found: ${input.target}`));
      }
      this.moveHeadPointer(targetCommit.hash, null, true);
      return ok({ summary: `Checked out commit ${targetCommit.shortHash} (detached HEAD)` });
    }

    if (input.kind === 'remote-branch') {
      const remoteBranch = this.branches.find(
        (b) => b.kind === 'remote' && b.name === input.target,
      );
      if (!remoteBranch) {
        return err(validationError(`Demo remote branch not found: ${input.target}`));
      }
      const slashIndex = remoteBranch.name.indexOf('/');
      const localName =
        slashIndex > 0 ? remoteBranch.name.slice(slashIndex + 1) : remoteBranch.name;

      let localBranch = this.branches.find((b) => b.kind === 'local' && b.name === localName);
      const targetCommit = this.findCommitByHashOrPrefix(remoteBranch.lastCommitHash);
      const targetHash = targetCommit?.hash ?? this.repoInfo.headCommitHash ?? '';

      if (!localBranch) {
        localBranch = {
          name: localName,
          fullName: `refs/heads/${localName}`,
          kind: 'local',
          isHead: true,
          upstream: remoteBranch.name,
          ahead: 0,
          behind: 0,
          lastCommitHash: targetHash.slice(0, 7),
          isFavorite: false,
        };
        this.branches = [localBranch, ...this.branches];
      }
      this.moveHeadPointer(targetHash, localName, false);
      return ok({ summary: `Checked out tracking branch ${localName}` });
    }

    const branch = this.branches.find((b) => b.kind === 'local' && b.name === input.target);
    if (!branch) {
      return err(validationError(`Demo branch not found: ${input.target}`));
    }
    const targetCommit = this.findCommitByHashOrPrefix(branch.lastCommitHash);
    const targetHash = targetCommit?.hash ?? this.repoInfo.headCommitHash ?? '';
    this.moveHeadPointer(targetHash, branch.name, false);
    return ok({ summary: `Switched to branch ${branch.name}` });
  }

  async createBranch(
    _repoPath: string,
    input: CreateBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (this.branches.some((b) => b.kind === 'local' && b.name === input.name)) {
      return err(validationError(`Local branch '${input.name}' already exists`));
    }

    const startCommit = input.startPoint
      ? this.resolveRefToCommit(input.startPoint)
      : this.findCommitByHashOrPrefix(this.repoInfo.headCommitHash ?? '');

    if (!startCommit) {
      return err(validationError(`Invalid demo start point: ${input.startPoint ?? 'HEAD'}`));
    }

    const newBranch: Branch = {
      name: input.name,
      fullName: `refs/heads/${input.name}`,
      kind: 'local',
      isHead: input.checkout,
      upstream: null,
      ahead: 0,
      behind: 0,
      lastCommitHash: startCommit.shortHash,
      isFavorite: false,
    };

    this.branches = [newBranch, ...this.branches];
    if (input.checkout) {
      this.moveHeadPointer(startCommit.hash, input.name, false);
    } else {
      this.syncCommitRefs();
    }

    return ok({
      summary: input.checkout
        ? `Created and checked out branch ${input.name}`
        : `Created branch ${input.name}`,
    });
  }

  async deleteBranch(
    _repoPath: string,
    input: DeleteBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const branch = this.branches.find((b) => b.kind === 'local' && b.name === input.name);
    if (!branch) {
      return err(validationError(`Branch '${input.name}' does not exist`));
    }
    if (!this.repoInfo.isDetachedHead && this.repoInfo.currentBranch === input.name) {
      return err(validationError(`Cannot delete current HEAD branch '${input.name}'`));
    }

    if (!input.force) {
      const headReachable = this.collectReachableHashes('HEAD');
      const branchTip = this.findCommitByHashOrPrefix(branch.lastCommitHash);
      if (branchTip && headReachable && !headReachable.has(branchTip.hash)) {
        return err(branchNotMergedError(input.name));
      }
    }

    this.branches = this.branches.filter((b) => !(b.kind === 'local' && b.name === input.name));
    this.syncCommitRefs();
    return ok({ summary: `Deleted branch ${input.name}` });
  }

  async mergeBranch(
    _repoPath: string,
    input: MergeBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const sourceCommit = this.resolveRefToCommit(input.sourceBranch);
    const headCommit = this.findCommitByHashOrPrefix(this.repoInfo.headCommitHash ?? '');
    if (!sourceCommit || !headCommit) {
      return err(validationError(`Branch not found: ${input.sourceBranch}`));
    }

    if (
      this.repoInfo.currentBranch === 'feature/dag-renderer' &&
      input.sourceBranch === 'fix/diff-unicode'
    ) {
      this.preConflictWorkingTree = this.workingTreeChanges.map((f) => ({ ...f }));
      this.activeOperation = 'merge';
      this.pendingMergeSource = input.sourceBranch;
      this.conflictedFiles.clear();
      const conflictPaths: string[] = [];
      for (const cf of DEMO_CONFLICT_FILES) {
        this.conflictedFiles.set(cf.filePath, cf);
        conflictPaths.push(cf.filePath);
        const existingIdx = this.workingTreeChanges.findIndex((f) => f.path === cf.filePath);
        const conflictedChange: FileChange = {
          path: cf.filePath,
          oldPath: null,
          status: 'conflicted',
          staged: false,
          unstaged: true,
          insertions: null,
          deletions: null,
        };
        if (existingIdx >= 0) {
          this.workingTreeChanges[existingIdx] = conflictedChange;
        } else {
          this.workingTreeChanges = [conflictedChange, ...this.workingTreeChanges];
        }
      }
      this.repoInfo = { ...this.repoInfo, activeOperation: 'merge' };
      return err(
        conflictError(
          'merge paused due to merge conflicts',
          `Conflicted files: ${conflictPaths.join(', ')}`,
        ),
      );
    }

    const headReachable = this.collectReachableHashes('HEAD');
    if (headReachable?.has(sourceCommit.hash)) {
      return ok({ summary: `Already up to date with ${input.sourceBranch}` });
    }

    const sourceReachable = this.collectReachableHashes(input.sourceBranch);
    if (!input.noFastForward && sourceReachable?.has(headCommit.hash)) {
      this.moveHeadPointer(
        sourceCommit.hash,
        this.repoInfo.currentBranch,
        this.repoInfo.isDetachedHead,
      );
      return ok({ summary: `Fast-forwarded to ${input.sourceBranch}` });
    }

    const newHash = this.nextDemoHash();
    const targetName = this.repoInfo.currentBranch ?? 'HEAD';
    const mergeCommit: Commit = {
      hash: newHash,
      shortHash: newHash.slice(0, 7),
      parentHashes: [headCommit.hash, sourceCommit.hash],
      authorName: 'You (Demo User)',
      authorEmail: 'you@gitanvil.dev',
      authoredAt: new Date().toISOString(),
      subject: `Merge branch '${input.sourceBranch}' into ${targetName}`,
      body: '',
      refs: [],
    };
    this.commits = [mergeCommit, ...this.commits];
    this.moveHeadPointer(newHash, this.repoInfo.currentBranch, this.repoInfo.isDetachedHead);
    return ok({ summary: `Merged ${input.sourceBranch}` });
  }

  async rebaseBranch(
    _repoPath: string,
    input: RebaseBranchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const ontoCommit = this.resolveRefToCommit(input.ontoBranch);
    const currentBranch = this.repoInfo.currentBranch;
    if (!ontoCommit || !currentBranch) {
      return err(validationError(`Cannot rebase onto ${input.ontoBranch}`));
    }

    const ontoReachable = this.collectReachableHashes(input.ontoBranch) ?? new Set<string>();
    const branchReachable = this.collectReachableHashes(currentBranch) ?? new Set<string>();
    const uniqueCommits = this.commits
      .filter(
        (c) =>
          branchReachable.has(c.hash) && !ontoReachable.has(c.hash) && c.parentHashes.length <= 1,
      )
      .reverse();

    let baseHash = ontoCommit.hash;
    for (const orig of uniqueCommits) {
      const rebasedHash = this.nextDemoHash();
      const rebased: Commit = {
        ...orig,
        hash: rebasedHash,
        shortHash: rebasedHash.slice(0, 7),
        parentHashes: [baseHash],
        authoredAt: new Date().toISOString(),
        refs: [],
      };
      this.commits = [rebased, ...this.commits];
      baseHash = rebasedHash;
    }

    this.moveHeadPointer(baseHash, currentBranch, false);
    return ok({ summary: `Rebased ${currentBranch} onto ${input.ontoBranch}` });
  }

  async cherryPickCommit(
    _repoPath: string,
    input: CherryPickInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const source = this.findCommitByHashOrPrefix(input.commitHash);
    if (!source) {
      return err(validationError(`Demo commit not found: ${input.commitHash}`));
    }
    const prevHead = this.repoInfo.headCommitHash ?? this.commits[0]?.hash;
    const newHash = this.nextDemoHash();
    const picked: Commit = {
      hash: newHash,
      shortHash: newHash.slice(0, 7),
      parentHashes: prevHead ? [prevHead] : [],
      authorName: source.authorName,
      authorEmail: source.authorEmail,
      authoredAt: new Date().toISOString(),
      subject: source.subject,
      body: source.body,
      refs: [],
    };

    this.commits = [picked, ...this.commits];
    this.moveHeadPointer(newHash, this.repoInfo.currentBranch, this.repoInfo.isDetachedHead);
    return ok({ summary: `Cherry-picked ${source.shortHash}` });
  }

  async abortOperation(
    _repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    this.activeOperation = null;
    this.conflictedFiles.clear();
    this.pendingMergeSource = null;
    if (this.preConflictWorkingTree !== null) {
      this.workingTreeChanges = this.preConflictWorkingTree;
      this.preConflictWorkingTree = null;
    }
    if (this.preRebaseHeadHash !== null) {
      const origHash = this.preRebaseHeadHash;
      this.preRebaseHeadHash = null;
      this.pendingRebaseRemaining = null;
      this.pendingRebaseCurrentBaseHash = null;
      this.moveHeadPointer(origHash, this.repoInfo.currentBranch, this.repoInfo.isDetachedHead);
    }
    this.repoInfo = { ...this.repoInfo, activeOperation: null };
    return ok({ summary: `Aborted ${operation}` });
  }

  async continueOperation(
    _repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (!this.activeOperation) {
      return err(validationError(`No ${operation} operation in progress`));
    }
    if (this.conflictedFiles.size > 0) {
      const remaining = Array.from(this.conflictedFiles.keys());
      return err(
        conflictError(
          `Cannot continue ${operation}: unresolved conflicts remain`,
          `Conflicted files: ${remaining.join(', ')}`,
        ),
      );
    }

    if (this.pendingRebaseRemaining !== null) {
      const remaining = this.pendingRebaseRemaining;
      const baseHash = this.pendingRebaseCurrentBaseHash ?? this.repoInfo.headCommitHash;
      this.pendingRebaseRemaining = null;
      this.pendingRebaseCurrentBaseHash = null;
      return this.applyDemoRebaseEntries(remaining, baseHash);
    }

    const headCommit = this.findCommitByHashOrPrefix(this.repoInfo.headCommitHash ?? '');
    const sourceBranch = this.pendingMergeSource ?? 'fix/diff-unicode';
    const sourceCommit = this.resolveRefToCommit(sourceBranch);
    const newHash = this.nextDemoHash();
    const parents =
      operation === 'merge' && headCommit && sourceCommit
        ? [headCommit.hash, sourceCommit.hash]
        : headCommit
          ? [headCommit.hash]
          : [];
    const targetName = this.repoInfo.currentBranch ?? 'HEAD';
    const newCommit: Commit = {
      hash: newHash,
      shortHash: newHash.slice(0, 7),
      parentHashes: parents,
      authorName: 'You (Demo User)',
      authorEmail: 'you@gitanvil.dev',
      authoredAt: new Date().toISOString(),
      subject:
        operation === 'merge'
          ? `Merge branch '${sourceBranch}' into ${targetName}`
          : `Complete ${operation} on ${targetName}`,
      body: '',
      refs: [],
    };
    this.commits = [newCommit, ...this.commits];
    this.activeOperation = null;
    this.pendingMergeSource = null;
    this.preConflictWorkingTree = null;
    this.preRebaseHeadHash = null;
    this.workingTreeChanges = this.workingTreeChanges.filter((f) => !f.staged);
    this.moveHeadPointer(newHash, this.repoInfo.currentBranch, this.repoInfo.isDetachedHead);
    return ok({ summary: `Continued ${operation}` });
  }

  async skipOperation(
    _repoPath: string,
    operation: ActiveGitOperation,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (operation === 'merge') {
      return err(validationError('Skip is only supported for rebase and cherry-pick operations'));
    }
    this.conflictedFiles.clear();
    if (this.preConflictWorkingTree !== null) {
      this.workingTreeChanges = this.preConflictWorkingTree;
      this.preConflictWorkingTree = null;
    }

    if (this.pendingRebaseRemaining !== null) {
      const remaining = this.pendingRebaseRemaining;
      const baseHash = this.pendingRebaseCurrentBaseHash ?? this.repoInfo.headCommitHash;
      this.pendingRebaseRemaining = null;
      this.pendingRebaseCurrentBaseHash = null;
      return this.applyDemoRebaseEntries(remaining, baseHash);
    }

    this.activeOperation = null;
    this.preRebaseHeadHash = null;
    this.repoInfo = { ...this.repoInfo, activeOperation: null };
    return ok({ summary: `Skipped current ${operation} commit` });
  }

  async getInteractiveRebasePlan(
    _repoPath: string,
    baseCommit: string | null,
  ): Promise<Result<InteractiveRebasePlan, AppError>> {
    const headCommit = this.findCommitByHashOrPrefix(this.repoInfo.headCommitHash ?? '');
    if (!headCommit) {
      return err(validationError('No HEAD commit found in Demo repository'));
    }

    const baseTarget = baseCommit ? this.resolveRefToCommit(baseCommit) : null;
    if (baseCommit && !baseTarget) {
      return err(validationError(`Base commit not found: ${baseCommit}`));
    }

    const headReachable = this.collectReachableHashes('HEAD') ?? new Set<string>();
    const baseReachable = baseTarget
      ? (this.collectReachableHashes(baseTarget.hash) ?? new Set<string>())
      : new Set<string>();

    const collected = this.commits
      .filter(
        (c) =>
          headReachable.has(c.hash) && !baseReachable.has(c.hash) && c.parentHashes.length <= 1,
      )
      .reverse();

    const entries: InteractiveRebaseEntry[] = collected.map((c) => ({
      hash: c.hash,
      shortHash: c.shortHash,
      subject: c.subject,
      body: c.body,
      authorName: c.authorName,
      authoredAt: c.authoredAt,
      action: 'pick',
    }));

    if (entries.length === 0) {
      return err(validationError('No commits available to rebase in the selected range'));
    }

    return ok({
      baseCommit: baseTarget?.hash ?? null,
      branchName: this.repoInfo.currentBranch,
      entries,
    });
  }

  async executeInteractiveRebase(
    _repoPath: string,
    input: ExecuteInteractiveRebaseInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const baseCommit = input.baseCommit ? this.resolveRefToCommit(input.baseCommit) : null;
    this.preRebaseHeadHash = this.repoInfo.headCommitHash;
    return this.applyDemoRebaseEntries(input.entries, baseCommit?.hash ?? null);
  }

  private applyDemoRebaseEntries(
    entries: readonly InteractiveRebaseStepInput[],
    initialBaseHash: string | null,
  ): Result<BranchOperationOutcome, AppError> {
    let baseHash = initialBaseHash;

    for (let idx = 0; idx < entries.length; idx++) {
      const step = entries[idx]!;
      if (step.action === 'drop') continue;

      const orig = this.findCommitByHashOrPrefix(step.hash);
      const origSubject = orig?.subject ?? step.subject;
      const origBody = orig?.body ?? '';

      if ((step.action === 'squash' || step.action === 'fixup') && baseHash) {
        const prevIndex = this.commits.findIndex((c) => c.hash === baseHash);
        const prev = prevIndex >= 0 ? this.commits[prevIndex] : undefined;
        if (prev) {
          const squashedHash = this.nextDemoHash();
          const newMsg =
            step.action === 'squash' && step.newMessage?.trim() ? step.newMessage.trim() : null;
          const [msgSubject, ...msgBodyLines] = (newMsg ?? prev.subject).split('\n');
          this.commits[prevIndex] = {
            ...prev,
            hash: squashedHash,
            shortHash: squashedHash.slice(0, 7),
            subject: (msgSubject ?? prev.subject).trim(),
            body:
              newMsg !== null
                ? msgBodyLines.join('\n').trim()
                : step.action === 'squash'
                  ? [prev.body, origSubject, origBody].filter(Boolean).join('\n\n')
                  : prev.body,
          };
          baseHash = squashedHash;
        }
        continue;
      }

      const rebasedHash = this.nextDemoHash();
      const rawMsg =
        step.action === 'reword' && step.newMessage?.trim() ? step.newMessage.trim() : origSubject;
      const [subject, ...bodyLines] = rawMsg.split('\n');
      const rebased: Commit = {
        hash: rebasedHash,
        shortHash: rebasedHash.slice(0, 7),
        parentHashes: baseHash ? [baseHash] : [],
        authorName: orig?.authorName ?? 'You (Demo User)',
        authorEmail: orig?.authorEmail ?? 'you@gitanvil.dev',
        authoredAt: new Date().toISOString(),
        subject: (subject ?? origSubject).trim(),
        body: step.action === 'reword' ? bodyLines.join('\n').trim() : origBody,
        refs: [],
      };
      this.commits = [rebased, ...this.commits];
      baseHash = rebasedHash;

      if (step.action === 'edit') {
        this.activeOperation = 'rebase';
        this.pendingRebaseRemaining = entries.slice(idx + 1);
        this.pendingRebaseCurrentBaseHash = baseHash;
        this.moveHeadPointer(baseHash, this.repoInfo.currentBranch, this.repoInfo.isDetachedHead);
        return ok({
          summary: 'Interactive rebase paused for edit — use Continue, Skip, or Abort',
        });
      }
    }

    this.activeOperation = null;
    this.pendingRebaseRemaining = null;
    this.pendingRebaseCurrentBaseHash = null;
    this.preRebaseHeadHash = null;
    if (baseHash) {
      this.moveHeadPointer(baseHash, this.repoInfo.currentBranch, this.repoInfo.isDetachedHead);
    }
    this.repoInfo = { ...this.repoInfo, activeOperation: null };
    return ok({ summary: `Completed interactive rebase (${entries.length} commit(s))` });
  }

  async getConflictDetails(
    _repoPath: string,
    filePath: string,
  ): Promise<Result<ConflictFileDetails, AppError>> {
    const details = this.conflictedFiles.get(filePath);
    if (!details) {
      return err(validationError(`File is not in a conflicted state: ${filePath}`));
    }
    return ok(details);
  }

  async resolveConflict(
    _repoPath: string,
    input: ResolveConflictInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (!this.conflictedFiles.has(input.filePath)) {
      return err(validationError(`File is not in a conflicted state: ${input.filePath}`));
    }
    this.conflictedFiles.delete(input.filePath);
    if (input.resolutionMode === 'delete') {
      this.workingTreeChanges = this.workingTreeChanges.filter((f) => f.path !== input.filePath);
      return ok({ summary: `Resolved conflict by deleting ${input.filePath}` });
    }
    this.workingTreeChanges = this.workingTreeChanges.map((f) =>
      f.path === input.filePath ? { ...f, status: 'modified', staged: true, unstaged: false } : f,
    );
    return ok({ summary: `Marked ${input.filePath} as resolved` });
  }

  async fetch(
    repoPath: string,
    input: FetchInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    onProgress?.({
      repoPath,
      operation: 'fetch',
      phase: 'Receiving objects',
      percent: 50,
      finished: false,
    });
    onProgress?.({
      repoPath,
      operation: 'fetch',
      phase: 'Finished fetch',
      percent: 100,
      finished: true,
    });
    return ok({ summary: `Fetched from ${input.remote ?? 'origin'}` });
  }

  async pull(
    repoPath: string,
    input: PullInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    onProgress?.({
      repoPath,
      operation: 'pull',
      phase: 'Receiving objects',
      percent: 60,
      finished: false,
    });

    const currentBranch = this.repoInfo.currentBranch;
    if (currentBranch) {
      this.branches = this.branches.map((b) =>
        b.kind === 'local' && b.name === currentBranch ? { ...b, behind: 0 } : b,
      );
    }
    this.repoInfo = { ...this.repoInfo, behind: 0 };

    onProgress?.({
      repoPath,
      operation: 'pull',
      phase: 'Finished pull',
      percent: 100,
      finished: true,
    });
    return ok({
      summary:
        input.strategy === 'rebase'
          ? `Pulled and rebased ${currentBranch ?? 'HEAD'}`
          : `Pulled ${input.remote ?? 'origin'}`,
    });
  }

  async push(
    repoPath: string,
    input: PushInput,
    onProgress?: RemoteProgressCallback,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    onProgress?.({
      repoPath,
      operation: 'push',
      phase: 'Writing objects',
      percent: 50,
      finished: false,
    });

    try {
      if (this.repoInfo.behind > 0 && !input.forceWithLease) {
        return err(
          nonFastForwardError(
            'push rejected: remote contains commits you do not have locally (non-fast-forward)',
            `Branch '${this.repoInfo.currentBranch ?? 'HEAD'}' is ${this.repoInfo.behind} commit(s) behind upstream.`,
          ),
        );
      }

      const currentBranch = this.repoInfo.currentBranch;
      const headHash = this.repoInfo.headCommitHash;
      if (currentBranch && headHash) {
        const remoteName = input.remote ?? 'origin';
        const trackingName = `${remoteName}/${currentBranch}`;
        this.branches = this.branches.map((b) => {
          if (b.kind === 'local' && b.name === currentBranch) {
            return {
              ...b,
              upstream: b.upstream ?? trackingName,
              ahead: 0,
              behind: 0,
            };
          }
          if (b.kind === 'remote' && b.name === trackingName) {
            return { ...b, lastCommitHash: headHash.slice(0, 7) };
          }
          return b;
        });
      }
      this.repoInfo = { ...this.repoInfo, ahead: 0, behind: 0 };
      this.syncCommitRefs();
      return ok({
        summary: input.forceWithLease ? 'Force-pushed (--force-with-lease)' : 'Pushed to origin',
      });
    } finally {
      onProgress?.({
        repoPath,
        operation: 'push',
        phase: 'Finished push',
        percent: 100,
        finished: true,
      });
    }
  }

  async createShelf(
    _repoPath: string,
    input: CreateShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const pathSet = input.paths ? new Set(input.paths) : null;
    const filesToShelve = this.workingTreeChanges.filter((f) => {
      if (!input.includeUntracked && f.status === 'untracked') return false;
      return pathSet ? pathSet.has(f.path) : true;
    });

    if (filesToShelve.length === 0) {
      return err(validationError('No local changes to shelve'));
    }

    const newEntry: ShelfEntry = {
      id: `shelf-${this.shelfCounter++}`,
      name: input.name,
      branchName: this.repoInfo.currentBranch ?? 'HEAD',
      createdAt: new Date().toISOString(),
      files: filesToShelve.map((f) => ({ ...f })),
    };

    const shelvedPaths = new Set(filesToShelve.map((f) => f.path));
    this.shelfEntries = [newEntry, ...this.shelfEntries];
    this.workingTreeChanges = this.workingTreeChanges.filter((f) => !shelvedPaths.has(f.path));

    return ok({ summary: `Shelved "${input.name}"` });
  }

  async applyShelf(
    _repoPath: string,
    input: ApplyShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const entry = this.shelfEntries.find((s) => s.id === input.shelfId);
    if (!entry) {
      return err(validationError(`Shelf entry not found: ${input.shelfId}`));
    }

    const existingPaths = new Set(this.workingTreeChanges.map((f) => f.path));
    const restored = entry.files.filter((f) => !existingPaths.has(f.path));
    this.workingTreeChanges = [...this.workingTreeChanges, ...restored];

    if (input.pop) {
      this.shelfEntries = this.shelfEntries.filter((s) => s.id !== input.shelfId);
    }

    return ok({
      summary: input.pop ? `Popped ${entry.name}` : `Applied ${entry.name}`,
    });
  }

  async dropShelf(
    _repoPath: string,
    input: DropShelfInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const exists = this.shelfEntries.some((s) => s.id === input.shelfId);
    if (!exists) {
      return err(validationError(`Shelf entry not found: ${input.shelfId}`));
    }
    this.shelfEntries = this.shelfEntries.filter((s) => s.id !== input.shelfId);
    return ok({ summary: `Dropped ${input.shelfId}` });
  }

  async applyPatch(
    _repoPath: string,
    input: ApplyPatchInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    this.workingTreeChanges = this.workingTreeChanges.map((f) => {
      if (f.path !== input.filePath) return f;
      if (input.cached && !input.reverse) {
        return { ...f, staged: true };
      }
      if (input.cached && input.reverse) {
        return { ...f, staged: false, unstaged: true };
      }
      return f;
    });
    const verb = input.reverse ? (input.cached ? 'Unstaged' : 'Reverted') : 'Staged';
    return ok({ summary: `${verb} changes in ${input.filePath}` });
  }

  async listSubmodules(_repoPath: string): Promise<Result<SubmoduleInfo[], AppError>> {
    return ok(this.submodules.map((s) => ({ ...s })));
  }

  async initSubmodule(
    _repoPath: string,
    input: InitSubmoduleInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (input.path !== undefined) {
      const target = this.submodules.find((s) => s.path === input.path);
      if (!target) {
        return err(validationError(`Submodule not found: ${input.path}`));
      }
    }
    return ok({
      summary: input.path ? `Initialized submodule ${input.path}` : 'Initialized all submodules',
    });
  }

  async updateSubmodule(
    _repoPath: string,
    input: UpdateSubmoduleInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    if (input.path !== undefined) {
      const exists = this.submodules.some((s) => s.path === input.path);
      if (!exists) {
        return err(validationError(`Submodule not found: ${input.path}`));
      }
    }

    this.submodules = this.submodules.map((sub) => {
      if (input.path !== undefined && sub.path !== input.path) {
        return sub;
      }
      if (sub.state === 'uninitialized' && !input.init) {
        return sub;
      }
      return {
        ...sub,
        state: 'clean',
        describe: sub.describe ?? 'v1.0.0',
      };
    });

    return ok({
      summary: input.path ? `Updated submodule ${input.path}` : 'Updated submodules',
    });
  }

  async listWorktrees(repoPath: string): Promise<Result<WorktreeInfo[], AppError>> {
    return ok(
      this.worktrees.map((wt) => {
        const isMainRef = wt.isMain && repoPath === DEMO_REPO_PATH;
        return {
          ...wt,
          headCommitHash: wt.isMain ? this.repoInfo.headCommitHash : wt.headCommitHash,
          shortHash: wt.isMain
            ? (this.repoInfo.headCommitHash?.slice(0, 7) ?? wt.shortHash)
            : wt.shortHash,
          branch: wt.isMain
            ? this.repoInfo.isDetachedHead
              ? null
              : this.repoInfo.currentBranch
            : wt.branch,
          isDetached: wt.isMain ? this.repoInfo.isDetachedHead : wt.isDetached,
          isCurrent: isMainRef || wt.path === repoPath,
        };
      }),
    );
  }

  async addWorktree(
    _repoPath: string,
    input: AddWorktreeInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const rawSeg = input.path.split(/[\\/]/).filter(Boolean).pop() ?? 'worktree';
    const wtName = rawSeg.replace(/^gitanvil-/i, '');
    const wtPath = input.path.startsWith('demo://') ? input.path : `demo://gitanvil-${wtName}`;

    if (this.worktrees.some((wt) => wt.path === wtPath)) {
      return err(validationError(`Worktree already exists at ${wtPath}`));
    }

    const baseCommit = input.branch
      ? (this.resolveRefToCommit(input.branch) ?? this.commits[0])
      : this.commits[0];
    const headHash = baseCommit?.hash ?? this.repoInfo.headCommitHash ?? null;

    if (input.newBranch) {
      if (this.branches.some((b) => b.kind === 'local' && b.name === input.newBranch)) {
        return err(validationError(`Local branch '${input.newBranch}' already exists`));
      }
      this.branches = [
        ...this.branches,
        {
          name: input.newBranch,
          fullName: `refs/heads/${input.newBranch}`,
          kind: 'local',
          isHead: false,
          upstream: null,
          ahead: 0,
          behind: 0,
          lastCommitHash: headHash?.slice(0, 7) ?? 'f9a1c2d',
          isFavorite: false,
        },
      ];
    }

    const isDetached = Boolean(input.detach);
    const branchName = isDetached ? null : (input.newBranch ?? input.branch ?? 'HEAD');

    this.worktrees = [
      ...this.worktrees,
      {
        path: wtPath,
        name: wtName,
        headCommitHash: headHash,
        shortHash: headHash ? headHash.slice(0, 7) : null,
        branch: branchName,
        isBare: false,
        isDetached,
        isMain: false,
        isLocked: false,
        lockReason: null,
        isPrunable: false,
        prunableReason: null,
      },
    ];

    return ok({ summary: `Added worktree ${wtName} (${wtPath})` });
  }

  async removeWorktree(
    _repoPath: string,
    input: RemoveWorktreeInput,
  ): Promise<Result<BranchOperationOutcome, AppError>> {
    const target = this.worktrees.find((wt) => wt.path === input.worktreePath);
    if (!target) {
      return err(validationError(`Worktree not found: ${input.worktreePath}`));
    }
    if (target.isMain) {
      return err(validationError('Cannot remove the main worktree'));
    }

    this.worktrees = this.worktrees.filter((wt) => wt.path !== input.worktreePath);
    return ok({ summary: `Removed worktree ${target.name}` });
  }

  private nextDemoHash(): string {
    const hexSuffix = (this.commitCounter++).toString(16).padStart(4, '0');
    return `de00${hexSuffix}a1b2c3d4e5f60718293a4b5c6d7e8f90`;
  }

  private findCommitByHashOrPrefix(hashOrPrefix: string): Commit | undefined {
    const q = hashOrPrefix.trim().toLowerCase();
    if (!q) return undefined;
    return this.commits.find(
      (c) => c.hash.toLowerCase() === q || c.hash.toLowerCase().startsWith(q),
    );
  }

  private resolveRefToCommit(ref: string): Commit | undefined {
    if (ref === 'HEAD') {
      return this.findCommitByHashOrPrefix(this.repoInfo.headCommitHash ?? '');
    }
    const branchMeta = this.branches.find((b) => b.name === ref || b.fullName === ref);
    if (branchMeta) {
      return this.findCommitByHashOrPrefix(branchMeta.lastCommitHash);
    }
    return this.findCommitByHashOrPrefix(ref);
  }

  private moveHeadPointer(
    targetHash: string,
    branchName: string | null,
    isDetachedHead: boolean,
  ): void {
    this.branches = this.branches.map((b) => {
      if (b.kind !== 'local') return b;
      const isCurrent = !isDetachedHead && branchName !== null && b.name === branchName;
      return {
        ...b,
        isHead: isCurrent,
        lastCommitHash: isCurrent ? targetHash.slice(0, 7) : b.lastCommitHash,
      };
    });

    const activeBranch = branchName
      ? this.branches.find((b) => b.kind === 'local' && b.name === branchName)
      : undefined;

    this.repoInfo = {
      ...this.repoInfo,
      currentBranch: isDetachedHead ? null : branchName,
      headCommitHash: targetHash,
      isDetachedHead,
      ahead: activeBranch?.ahead ?? 0,
      behind: activeBranch?.behind ?? 0,
      activeOperation: this.activeOperation,
    };

    this.syncCommitRefs();
  }

  private syncCommitRefs(): void {
    const tagByHash = new Map<string, string[]>();
    for (const t of this.tags) {
      const target = this.findCommitByHashOrPrefix(t.targetHash);
      if (target) {
        const arr = tagByHash.get(target.hash) ?? [];
        arr.push(t.name);
        tagByHash.set(target.hash, arr);
      }
    }

    this.commits = this.commits.map((commit) => {
      const refs: Commit['refs'][number][] = [];
      const isHeadCommit = commit.hash === this.repoInfo.headCommitHash;

      if (isHeadCommit && this.repoInfo.isDetachedHead) {
        refs.push({ name: 'HEAD', kind: 'head' });
      }

      for (const b of this.branches) {
        const tip = this.findCommitByHashOrPrefix(b.lastCommitHash);
        if (tip?.hash !== commit.hash) continue;
        if (b.kind === 'local') {
          const isActiveHead =
            !this.repoInfo.isDetachedHead && this.repoInfo.currentBranch === b.name;
          refs.push({ name: b.name, kind: isActiveHead ? 'head' : 'local-branch' });
        } else {
          refs.push({ name: b.name, kind: 'remote-branch' });
        }
      }

      for (const tagName of tagByHash.get(commit.hash) ?? []) {
        refs.push({ name: tagName, kind: 'tag' });
      }

      return { ...commit, refs };
    });
  }

  private collectReachableHashes(targetBranch: string): Set<string> | null {
    let tipCommit: Commit | undefined;

    if (targetBranch === 'HEAD') {
      tipCommit =
        this.commits.find((c) => c.hash === this.repoInfo.headCommitHash) ?? this.commits[0];
    } else {
      tipCommit = this.commits.find((c) =>
        c.refs.some((r) => r.name === targetBranch || r.name === `origin/${targetBranch}`),
      );
      if (!tipCommit) {
        const branchMeta = this.branches.find(
          (b) => b.name === targetBranch || b.fullName === targetBranch,
        );
        if (branchMeta) {
          tipCommit = this.commits.find(
            (c) =>
              c.hash === branchMeta.lastCommitHash || c.hash.startsWith(branchMeta.lastCommitHash),
          );
        }
      }
    }

    if (!tipCommit) {
      return new Set<string>();
    }

    const byHash = new Map(this.commits.map((c) => [c.hash, c]));
    const reachable = new Set<string>();
    const queue: string[] = [tipCommit.hash];

    while (queue.length > 0) {
      const currentHash = queue.shift()!;
      if (reachable.has(currentHash)) continue;
      reachable.add(currentHash);

      const commit = byHash.get(currentHash);
      if (!commit) continue;
      for (const parentHash of commit.parentHashes) {
        if (!reachable.has(parentHash)) {
          queue.push(parentHash);
        }
      }
    }

    return reachable;
  }
}
