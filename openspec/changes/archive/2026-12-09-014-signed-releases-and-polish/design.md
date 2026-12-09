# Design: 014-signed-releases-and-polish

## Architecture & Decisions

- **Warning-Free `electron-builder` v26 Linux & Windows Packaging**:
  - `package.json` sets `"desktopName": "gitanvil.desktop"` and `electron-builder.yml` sets `linux.syncDesktopName: true` and `linux.executableName: gitanvil` so Linux desktop integration matches `StartupWMClass: gitanvil` with zero packaging warnings.
  - Explicit `appImage.artifactName`, `deb.artifactName`, `nsis.artifactName`, and `portable.artifactName` prevent filename collisions between NSIS installer and Portable Windows executables.
- **Secret-Free Code Signing**:
  - `electron-builder.yml` configures `win.signtoolOptions` (`signingHashAlgorithms: ['sha256']`, `rfc3161TimeStampServer: http://timestamp.digicert.com`) without embedding any certificate files or passwords.
  - `.github/workflows/release.yml` binds `CSC_LINK` / `CSC_KEY_PASSWORD` from GitHub Secrets and enables `CSC_IDENTITY_AUTO_DISCOVERY=false` when secrets are absent so unsigned local/CI builds remain clean.
  - Optional GPG detached signing (`SHA256SUMS.asc`) runs in the release job only when `secrets.GPG_PRIVATE_KEY` is configured.
- **Deterministic Checksums (`scripts/generate-checksums.mjs`)**:
  - Cross-platform Node ESM script inspecting top-level release files (`.AppImage`, `.deb`, `.exe`, `.zip`, `.tar.gz`, `.rpm`), ignoring `.blockmap`, `SHA256SUMS`, `SHA256SUMS.asc`, and directories, outputting `<hex>  <filename>\n` sorted alphabetically.
