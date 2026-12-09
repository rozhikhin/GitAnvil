# Delta Specification: Branches & Shelf

## ADDED Requirements

### Requirement: Fetch, Pull & Push Operations

The system SHALL support fetching remote refs (with optional `--prune`), pulling remote updates using `merge`, `rebase`, or `ff-only` strategies, and pushing local commits (with optional upstream tracking `-u` and `--force-with-lease`), refreshing branch ahead/behind counts and the commit graph upon completion.

#### Scenario: Push rejected as non-fast-forward then resolved

- **GIVEN** a local branch whose remote tracking branch has diverged with newer commits (`behind > 0`)
- **WHEN** the user executes `push` without `forceWithLease`
- **THEN** the system returns a typed `NON_FAST_FORWARD` `Result` error, and succeeds once the user either pulls remote changes or explicitly retries with `forceWithLease: true`

### Requirement: Remote Sync Progress & Typed Diagnostics

The system SHALL stream remote operation progress events (`operation`, `phase`, `percent`, `finished`) during `fetch`, `pull`, and `push`, and SHALL classify authentication failures as `AUTH_ERROR` and missing remotes or upstreams as `REMOTE_NOT_CONFIGURED`.

#### Scenario: Missing remote configuration rejected cleanly

- **GIVEN** a repository with no configured Git remotes
- **WHEN** the user triggers `fetch`, `pull`, or `push`
- **THEN** the system returns `REMOTE_NOT_CONFIGURED` without hanging for interactive credentials
