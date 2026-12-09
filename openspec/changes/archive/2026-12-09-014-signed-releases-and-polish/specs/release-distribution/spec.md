# Specification: Release & Distribution

## ADDED Requirements

### Requirement: Warning-Free Cross-Platform Electron Packaging

`package.json` and `electron-builder.yml` SHALL declare `desktopName: "gitanvil.desktop"`, `linux.syncDesktopName: true`, `linux.executableName: "gitanvil"`, and collision-free artifact names for Linux (`AppImage`, `deb`) and Windows (`nsis`, `portable`) targets so packaging completes without desktop-entry warnings or output collisions.

#### Scenario: Linux and Windows packaging metadata is aligned

- **GIVEN** `package.json` and `electron-builder.yml` configured for GitAnvil releases
- **WHEN** `electron-builder` packages Linux (`AppImage`, `deb`) or Windows (`nsis`, `portable`) targets
- **THEN** Linux emits no missing-`desktopName` warnings, `StartupWMClass` matches `gitanvil`, and NSIS and Portable executables use distinct filenames

### Requirement: Environment-Driven Code Signing Without Hardcoded Secrets

Release signing configuration SHALL supply Windows Authenticode credentials (`WIN_CSC_LINK`, `WIN_CSC_KEY_PASSWORD`) and optional GPG release signing keys (`GPG_PRIVATE_KEY`, `GPG_PASSPHRASE`) exclusively via environment variables and CI secrets, allowing unsigned local and CI verification builds to succeed when secrets are unset.

#### Scenario: Release configuration contains no embedded credentials

- **GIVEN** `electron-builder.yml` and `.github/workflows/release.yml`
- **WHEN** inspected for signing settings or executed without signing secrets
- **THEN** no certificate files or passwords are hardcoded in the repository and unsigned builds succeed cleanly

### Requirement: Deterministic SHA256SUMS & Automated Tag Release Workflow

`scripts/generate-checksums.mjs` SHALL compute sorted standard `sha256sum`-compatible `SHA256SUMS` entries exclusively for top-level release artifacts (`.AppImage`, `.deb`, `.exe`, `.zip`, `.tar.gz`, `.rpm`) while excluding `.blockmap` and unpacked directories, and `.github/workflows/release.yml` SHALL verify, package across Linux and Windows, generate/verify `SHA256SUMS`, and publish GitHub Releases on `v*` tags.

#### Scenario: Checksum manifest excludes non-release metadata and verifies cleanly

- **GIVEN** a distribution directory containing release installers alongside `.blockmap`, `.yml`, and unpacked subdirectories
- **WHEN** `scripts/generate-checksums.mjs` generates `SHA256SUMS`
- **THEN** only top-level release installers appear in sorted `<sha256>  <filename>` format matching `node:crypto` digests
