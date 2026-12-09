import type { Branch } from '@core/branches/domain/entities/Branch';
import type { ShelfEntry } from '@core/branches/domain/entities/ShelfEntry';
import type { Tag } from '@core/branches/domain/entities/Tag';
import type { FileChange } from '@core/changes/domain/entities/FileChange';
import type { FileDiff } from '@core/changes/domain/entities/FileDiff';
import type { Commit, CommitDetails, CommitFilter } from '@core/history/domain/entities/Commit';
import type { RepositoryInfo } from '@core/repository/domain/entities/RepositoryInfo';
import type {
  CommitChangesInput,
  GetFileDiffOptions,
  GitRepositoryPort,
} from '@core/repository/domain/ports/GitRepositoryPort';
import { validationError, type AppError } from '@shared/kernel/errors';
import { err, ok, type Result } from '@shared/kernel/result';
import { parseGitDiff } from '@infra/git/parsers/GitDiffParser';
import {
  DEMO_BRANCHES,
  DEMO_COMMITS,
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
  private repoInfo: RepositoryInfo = { ...DEMO_REPOSITORY_INFO };
  private branches: Branch[] = DEMO_BRANCHES.map((b) => ({ ...b }));
  private tags: Tag[] = DEMO_TAGS.map((t) => ({ ...t }));
  private commits: Commit[] = DEMO_COMMITS.map((c) => ({ ...c, refs: [...c.refs] }));
  private workingTreeChanges: FileChange[] = DEMO_WORKING_TREE_CHANGES.map((f) => ({ ...f }));
  private shelfEntries: ShelfEntry[] = DEMO_SHELF_ENTRIES.map((s) => ({
    ...s,
    files: [...s.files],
  }));
  private commitCounter = 1;

  async isValidRepository(_repoPath: string): Promise<Result<boolean, AppError>> {
    return ok(true);
  }

  async getRepositoryInfo(_repoPath: string): Promise<Result<RepositoryInfo, AppError>> {
    return ok({ ...this.repoInfo });
  }

  async getBranches(_repoPath: string): Promise<Result<Branch[], AppError>> {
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

    const limit = filter?.limit ?? 200;
    return ok(list.slice(0, limit));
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
    return ok(parseGitDiff(filePath, rawDiff, matchingChange?.status ?? 'modified'));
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

    const prevHead = this.commits[0]?.hash;
    const hexSuffix = (this.commitCounter++).toString(16).padStart(4, '0');
    const newHash = `de00${hexSuffix}a1b2c3d4e5f60718293a4b5c6d7e8f90`;

    // Move HEAD ref from previous commit to the new commit
    const currentBranchName = this.repoInfo.currentBranch ?? 'feature/dag-renderer';
    this.commits = this.commits.map((c) => ({
      ...c,
      refs: c.refs.filter((r) => !(r.kind === 'head' && r.name === currentBranchName)),
    }));

    const newCommit: Commit = {
      hash: newHash,
      shortHash: newHash.slice(0, 7),
      parentHashes: prevHead ? [prevHead] : [],
      authorName: 'You (Demo User)',
      authorEmail: 'you@gitanvil.dev',
      authoredAt: new Date().toISOString(),
      subject,
      body,
      refs: [{ name: currentBranchName, kind: 'head' }],
    };

    this.commits = [newCommit, ...this.commits];
    this.repoInfo = {
      ...this.repoInfo,
      headCommitHash: newHash,
      ahead: this.repoInfo.ahead + 1,
    };

    this.workingTreeChanges = this.workingTreeChanges.filter((f) => !committedSet.has(f.path));

    return ok(newHash);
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
