# Proposal: 014-signed-releases-and-polish

## Why

Completing Phase 4 (Polish & Distribution) requires clean, warning-free cross-platform `electron-builder` packaging for Linux (`AppImage`, `deb`) and Windows (`nsis`, `portable`), environment-driven code signing without hardcoded secrets, deterministic `SHA256SUMS` verification, and an automated GitHub Actions tag release pipeline ready for `v0.4.0` and `v1.0.0`.

## What Changes

- Configure `desktopName: "gitanvil.desktop"` in `package.json`, `linux.syncDesktopName: true`, `linux.executableName: "gitanvil"`, deterministic collision-free artifact names, and `win.signtoolOptions` (SHA-256 + RFC 3161 timestamping) in `electron-builder.yml`.
- Add `scripts/generate-checksums.mjs` (plus `dist:checksums` npm script) to produce deterministic `sha256sum`-compatible `SHA256SUMS` manifests for release binaries while excluding `.blockmap` and unpacked directories.
- Add `.github/workflows/release.yml` triggered on `v*` tags and `workflow_dispatch` to run dual-OS `npm run verify`, build Linux & Windows installers, sign via `WIN_CSC_LINK`/`WIN_CSC_KEY_PASSWORD` and optional `GPG_PRIVATE_KEY` secrets, verify `SHA256SUMS`, and publish GitHub Releases.
- Add `docs/RELEASE.md` release runbook, bump version to `0.4.0`, and verify real AppImage packaging + `SHA256SUMS` locally.
