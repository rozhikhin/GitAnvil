# Tasks: 014-signed-releases-and-polish

- [x] 1. Author OpenSpec specification for `release-distribution` and validate with `npm run openspec:validate`.
- [x] 2. Write TDD unit tests for `scripts/generate-checksums.mjs` and release configuration invariants (`tests/unit/release/releaseDistribution.spec.ts`).
- [x] 3. Implement `scripts/generate-checksums.mjs`, update `package.json` (`0.4.0`, `desktopName`, `dist:checksums`), `electron-builder.yml`, `.github/workflows/release.yml`, and `docs/RELEASE.md`.
- [x] 4. Verify local `AppImage` build with zero `desktopName` warnings and validate `SHA256SUMS` via `sha256sum -c`.
- [x] 5. Promote/archive OpenSpec change, update docs/CHANGELOG/roadmap, run `npm run format:check && npm run verify`, merge into `main`, and tag `v0.4.0`.
