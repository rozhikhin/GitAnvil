import { describe, expect, it } from 'vitest';
import { classifyGitError } from '@infra/git/parsers/GitErrorClassifier';
import { gitCommandError } from '@shared/kernel/errors';

describe('GitErrorClassifier', () => {
  it('classifies dirty working tree diagnostics as DIRTY_WORKING_TREE', () => {
    const raw = gitCommandError(
      'git checkout failed',
      'error: Your local changes to the following files would be overwritten by checkout:\n\tREADME.md\nPlease commit your changes or stash them before you switch branches.',
    );

    const mapped = classifyGitError('checkout', raw);
    expect(mapped.code).toBe('DIRTY_WORKING_TREE');
    expect(mapped.details).toContain('README.md');

    const worktreeDirty = classifyGitError(
      'removeWorktree',
      gitCommandError(
        'git worktree failed',
        "fatal: '../wt-dirty' contains modified or untracked files, use --force to delete it",
      ),
    );
    expect(worktreeDirty.code).toBe('DIRTY_WORKING_TREE');
  });

  it('classifies merge/rebase/cherry-pick conflict output as CONFLICT_ERROR with file list', () => {
    const raw = gitCommandError(
      'git merge failed',
      'Auto-merging src/index.ts\r\nCONFLICT (content): Merge conflict in src/index.ts\r\nCONFLICT (content): Merge conflict in README.md\r\nAutomatic merge failed; fix conflicts and then commit the result.',
    );

    const mapped = classifyGitError('merge', raw);
    expect(mapped.code).toBe('CONFLICT_ERROR');
    expect(mapped.message).toContain('merge');
    expect(mapped.details).toContain('src/index.ts');
    expect(mapped.details).toContain('README.md');

    const rebaseRaw = gitCommandError(
      'git rebase failed',
      'CONFLICT (content): Merge conflict in app.ts\nerror: could not apply deadbeef... feat: app change',
    );
    const rebaseMapped = classifyGitError('rebase', rebaseRaw);
    expect(rebaseMapped.code).toBe('CONFLICT_ERROR');
    expect(rebaseMapped.details).toContain('app.ts');
  });

  it('classifies unmerged branch deletion as BRANCH_NOT_MERGED', () => {
    const raw = gitCommandError(
      'git branch failed',
      "error: The branch 'feature/wip' is not fully merged.\nIf you are sure you want to delete it, run 'git branch -D feature/wip'.",
    );

    const mapped = classifyGitError('deleteBranch', raw, { branchName: 'feature/wip' });
    expect(mapped.code).toBe('BRANCH_NOT_MERGED');
    expect(mapped.message).toContain('feature/wip');
  });

  it('preserves GIT_COMMAND_ERROR for unrecognized git errors', () => {
    const raw = gitCommandError('git checkout failed', 'error: pathspec "unknown" did not match');
    const mapped = classifyGitError('checkout', raw);
    expect(mapped.code).toBe('GIT_COMMAND_ERROR');
  });

  it('classifies authentication failures as AUTH_ERROR', () => {
    for (const stderr of [
      "fatal: could not read Username for 'https://github.com': terminal prompts disabled",
      'remote: Invalid username or password.\nfatal: Authentication failed for https://example.com/repo.git/',
      'git@github.com: Permission denied (publickey).\nfatal: Could not read from remote repository.',
      'fatal: unable to access https://example.com/repo.git/: The requested URL returned error: 403',
    ]) {
      const mapped = classifyGitError('fetch', gitCommandError('git fetch failed', stderr));
      expect(mapped.code, `Expected AUTH_ERROR for ${stderr}`).toBe('AUTH_ERROR');
    }
  });

  it('classifies rejected pushes and non-ff pulls as NON_FAST_FORWARD', () => {
    for (const stderr of [
      '! [rejected]        main -> main (non-fast-forward)\nerror: failed to push some refs',
      '! [rejected]        main -> main (fetch first)\nhint: Updates were rejected because the remote contains work that you do not have locally.',
      'fatal: Not possible to fast-forward, aborting.',
      '! [rejected]        main -> main (stale info)',
    ]) {
      const mapped = classifyGitError('push', gitCommandError('git push failed', stderr));
      expect(mapped.code, `Expected NON_FAST_FORWARD for ${stderr}`).toBe('NON_FAST_FORWARD');
    }
  });

  it('classifies missing upstream or remote destination as REMOTE_NOT_CONFIGURED', () => {
    for (const stderr of [
      'fatal: The current branch feat/x has no upstream branch.',
      'fatal: No configured push destination.',
      "fatal: 'origin' does not appear to be a git repository",
    ]) {
      const mapped = classifyGitError('pull', gitCommandError('git pull failed', stderr));
      expect(mapped.code, `Expected REMOTE_NOT_CONFIGURED for ${stderr}`).toBe(
        'REMOTE_NOT_CONFIGURED',
      );
    }
  });
});
