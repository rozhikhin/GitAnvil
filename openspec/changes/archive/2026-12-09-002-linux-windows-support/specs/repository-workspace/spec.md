# Delta Spec: Repository Workspace

## ADDED Requirements

### Requirement: Cross-Platform Repository Path Normalization (Linux & Windows)

`RepoPath` SHALL normalize local paths across Linux and Windows without stripping POSIX `/` or Windows drive roots (`C:\`, `C:/`), and SHALL extract the repository basename for Windows drive paths and UNC shares.

#### Scenario: Normalize Windows drive and UNC paths

- **GIVEN** a Windows path `C:\Users\Alex\Repos\GitAnvil\` or UNC path `\\fileserver\repos\GitAnvil\`
- **WHEN** `RepoPath.create` validates and normalizes the input
- **THEN** trailing separators are trimmed while preserving drive root `C:\` and basename resolves to `GitAnvil`

### Requirement: Cross-Platform Git Executable Discovery & UTF-8 Output

`GitCliRunner` SHALL configure Git for unescaped UTF-8 paths (`core.quotepath=false`, `i18n.logOutputEncoding=UTF-8`) and, on Windows, SHALL fall back to standard Git for Windows installation paths if `git` is absent from `PATH`.

#### Scenario: Windows fallback when git is not on PATH

- **GIVEN** GitAnvil runs on Windows and spawning `git` from `PATH` fails with `ENOENT`
- **WHEN** `GitCliRunner` probes standard Git for Windows candidate paths (`ProgramFiles`, `ProgramFiles(x86)`, `LocalAppData`)
- **THEN** it executes the discovered `git.exe` or returns a clear `GIT_COMMAND_ERROR` instructing the user to install Git
