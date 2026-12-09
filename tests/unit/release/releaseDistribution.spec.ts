import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  collectReleaseArtifacts,
  computeSha256,
  formatChecksums,
  generateChecksumsFile,
  isReleaseArtifact,
} from '../../../scripts/generate-checksums.mjs';

const ROOT_DIR = resolve(process.cwd());
const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe('Release Checksums & Distribution Configuration', () => {
  it('filters release artifacts deterministically and generates SHA256SUMS', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gitanvil-release-'));
    tempDirs.push(dir);

    const artifacts: Record<string, string> = {
      'GitAnvil-0.4.0-x64.AppImage': 'appimage-binary-payload',
      'gitanvil_0.4.0_amd64.deb': 'deb-binary-payload',
      'GitAnvil-0.4.0-x64-setup.exe': 'nsis-installer-payload',
      'GitAnvil-0.4.0-x64-portable.exe': 'portable-binary-payload',
    };

    for (const [name, content] of Object.entries(artifacts)) {
      await writeFile(join(dir, name), content, 'utf8');
    }

    // Non-release files and unpacked directories MUST be excluded
    await writeFile(join(dir, 'latest-linux.yml'), 'version: 0.4.0\n', 'utf8');
    await writeFile(join(dir, 'GitAnvil-0.4.0-x64-setup.exe.blockmap'), 'blockmap', 'utf8');
    await writeFile(join(dir, 'SHA256SUMS'), 'old-checksums', 'utf8');
    await writeFile(join(dir, 'SHA256SUMS.asc'), 'old-sig', 'utf8');
    await mkdir(join(dir, 'linux-unpacked'), { recursive: true });
    await writeFile(join(dir, 'linux-unpacked', 'gitanvil.AppImage'), 'nested-ignored', 'utf8');

    expect(isReleaseArtifact('GitAnvil-0.4.0-x64.AppImage')).toBe(true);
    expect(isReleaseArtifact('GitAnvil-0.4.0-x64-setup.exe.blockmap')).toBe(false);
    expect(isReleaseArtifact('latest-linux.yml')).toBe(false);

    const selected = await collectReleaseArtifacts(dir);
    expect(selected).toEqual([
      'GitAnvil-0.4.0-x64-portable.exe',
      'GitAnvil-0.4.0-x64-setup.exe',
      'GitAnvil-0.4.0-x64.AppImage',
      'gitanvil_0.4.0_amd64.deb',
    ]);

    const outputPath = join(dir, 'SHA256SUMS');
    const result = await generateChecksumsFile(dir, outputPath);
    expect(result.entries).toHaveLength(4);

    const written = await readFile(outputPath, 'utf8');
    expect(written.endsWith('\n')).toBe(true);
    expect(written).not.toContain('\r\n');

    const expectedLines = selected.map((file) => {
      const digest = createHash('sha256').update(artifacts[file]!, 'utf8').digest('hex');
      expect(computeSha256(Buffer.from(artifacts[file]!, 'utf8'))).toBe(digest);
      return `${digest}  ${file}`;
    });
    expect(written).toBe(`${expectedLines.join('\n')}\n`);
    expect(formatChecksums(result.entries)).toBe(written);
  });

  it('rejects empty distribution directory unless allowEmpty is enabled', async () => {
    const emptyDir = await mkdtemp(join(tmpdir(), 'gitanvil-release-empty-'));
    tempDirs.push(emptyDir);

    await expect(generateChecksumsFile(emptyDir)).rejects.toThrow(/No release artifacts found/);
    const emptyResult = await generateChecksumsFile(emptyDir, join(emptyDir, 'SHA256SUMS'), {
      allowEmpty: true,
    });
    expect(emptyResult.entries).toEqual([]);
  });

  it('configures package.json, electron-builder.yml, and release workflow cleanly without secrets', async () => {
    const pkgRaw = await readFile(join(ROOT_DIR, 'package.json'), 'utf8');
    const pkg = JSON.parse(pkgRaw) as {
      version: string;
      desktopName?: string;
      scripts: Record<string, string>;
    };
    expect(pkg.version).toBe('0.4.0');
    expect(pkg.desktopName).toBe('gitanvil.desktop');
    expect(pkg.scripts['dist:appimage']).toBeDefined();
    expect(pkg.scripts['dist:linux']).toBeDefined();
    expect(pkg.scripts['dist:win']).toBeDefined();
    expect(pkg.scripts['dist:checksums']).toBeDefined();
    expect(pkg.scripts['verify']).toBeDefined();

    const builderYml = await readFile(join(ROOT_DIR, 'electron-builder.yml'), 'utf8');
    expect(builderYml).toContain('appId: com.gitanvil.app');
    expect(builderYml).toContain('productName: GitAnvil');
    expect(builderYml).toContain('executableName: gitanvil');
    expect(builderYml).toContain('syncDesktopName: true');
    expect(builderYml).toContain('AppImage');
    expect(builderYml).toContain('deb');
    expect(builderYml).toContain('nsis');
    expect(builderYml).toContain('portable');
    expect(builderYml).toContain('- sha256');
    expect(builderYml).toContain('artifactName: ${productName}-${version}-${arch}-setup.${ext}');
    expect(builderYml).toContain('artifactName: ${productName}-${version}-${arch}-portable.${ext}');
    expect(builderYml).not.toMatch(/certificatePassword|BEGIN PRIVATE KEY|\.pfx/i);

    const releaseYml = await readFile(
      join(ROOT_DIR, '.github', 'workflows', 'release.yml'),
      'utf8',
    );
    expect(releaseYml).toContain('tags:');
    expect(releaseYml).toContain("'v*'");
    expect(releaseYml).toContain('workflow_dispatch');
    expect(releaseYml).toContain('ubuntu-latest');
    expect(releaseYml).toContain('windows-latest');
    expect(releaseYml).toContain('npm run format:check');
    expect(releaseYml).toContain('npm run verify');
    expect(releaseYml).toContain('secrets.WIN_CSC_LINK');
    expect(releaseYml).toContain('secrets.WIN_CSC_KEY_PASSWORD');
    expect(releaseYml).toContain('secrets.GPG_PRIVATE_KEY');
    expect(releaseYml).toContain('scripts/generate-checksums.mjs');
    expect(releaseYml).toContain('SHA256SUMS');
  });
});
