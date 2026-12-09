# Design: 009-interactive-rebase

## Architecture & Security

- **Pure Domain (`InteractiveRebaseService`)**:
  - `validateInteractiveRebasePlan` ensures at least one commit entry exists, rejects leading `squash`/`fixup` entries (including when preceded only by `drop` entries), rejects blank `reword` messages, and validates commit hashes.
  - `serializeRebaseTodo` strips `\r`/`\n` from subject comments so crafted commit subjects cannot inject extra todo lines.
  - `buildRebaseMessageQueue` computes the exact sequence of `GIT_EDITOR` prompts Git will emit: one message per `reword`, one combined message (or `null` for default) per contiguous `squash` run (even if interleaved with `fixup`), and zero prompts for `fixup`-only, `pick`, `edit`, or `drop`.
- **Cross-Platform Safe Execution (`GitCliAdapter`)**:
  - Creates a temporary directory via `mkdtemp`, writes `plan.todo`, `messages.json`, and two minimal Node scripts (`seq-editor.cjs`, `msg-editor.cjs`) executed with `ELECTRON_RUN_AS_NODE=1` via `process.execPath`.
  - Passes file paths via environment variables (`GITANVIL_REBASE_TODO`, `GITANVIL_REBASE_MESSAGES`), so user commit messages and subjects never enter any command string.
  - Cleans up the temporary directory in a `finally` block.
- **Pause, Skip, Continue & Abort**:
  - `edit` pauses and `CONFLICT_ERROR` during rebase reuse `activeOperation: 'rebase'` and `MergeConflictResolverModal`, while `skipOperation` runs `git rebase --skip` or `git cherry-pick --skip`.
