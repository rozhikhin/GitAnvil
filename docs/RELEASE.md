# GitAnvil Release & Code-Signing Guide

This guide covers building cross-platform installers (`AppImage`, `deb`, `nsis`, `portable`), verifying `SHA256SUMS`, configuring CI code-signing secrets, and tagging releases.

## 1. Local Verification & Packaging

Run the full quality gate before packaging:

```bash
npm run format:check && npm run verify
```

Build release packages (unsigned locally when signing env vars are unset):

- **Linux (`AppImage` only)**:
  ```bash
  npm run dist:appimage -- --publish never
  ```
- **Linux (`AppImage` + `deb`)**:
  ```bash
  npm run dist:linux -- --publish never
  ```
- **Windows (`nsis` + `portable`)**:
  ```bash
  npm run dist:win -- --publish never
  ```

Generate and verify `SHA256SUMS`:

```bash
npm run dist:checksums
(cd dist && sha256sum -c SHA256SUMS)
```

## 2. CI Code Signing (GitHub Actions Secrets)

No certificate files or passwords are stored in the repository. Configure the following secrets in **Repository Settings → Secrets and variables → Actions** for [.github/workflows/release.yml](file:///data/repos/my/GitAnvil/.github/workflows/release.yml):

| Secret                 | Required                                    | Purpose                                                                                                                                                                                                                           |
| :--------------------- | :------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WIN_CSC_LINK`         | Optional (recommended for Windows releases) | Base64-encoded `.pfx`/`.p12` Authenticode certificate or URL for `electron-builder` SHA-256 signing (`http://timestamp.digicert.com`). When omitted, Windows builds still succeed unsigned (`CSC_IDENTITY_AUTO_DISCOVERY=false`). |
| `WIN_CSC_KEY_PASSWORD` | Required when `WIN_CSC_LINK` is set         | Password unlocking the Windows Authenticode certificate.                                                                                                                                                                          |
| `GPG_PRIVATE_KEY`      | Optional                                    | ASCII-armored GPG private key used to create detached signature `SHA256SUMS.asc` on `SHA256SUMS`.                                                                                                                                 |
| `GPG_PASSPHRASE`       | Optional                                    | Passphrase for `GPG_PRIVATE_KEY` when the key is passphrase-protected.                                                                                                                                                            |

## 3. Release Checklist (`v0.4.0` / `v1.0.0`)

1. Ensure `main` passes `npm run format:check && npm run verify`.
2. Bump `"version"` in `package.json` and update `CHANGELOG.md` and `docs/PROGRESS.md`.
3. Create an annotated tag on `main`:
   ```bash
   git tag -a v0.4.0 -m "Release v0.4.0"
   git push origin main --tags
   ```
4. `.github/workflows/release.yml` automatically verifies both OSes, builds `AppImage`, `deb`, `nsis`, and `portable`, generates `SHA256SUMS` (+ `SHA256SUMS.asc` if GPG secret is set), and publishes the GitHub Release.
