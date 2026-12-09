import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RELEASE_EXTENSIONS = ['.AppImage', '.deb', '.exe', '.zip', '.tar.gz', '.rpm'];

/**
 * Returns true if the filename is a distributable release binary/package.
 */
export function isReleaseArtifact(filename) {
  if (
    filename === 'SHA256SUMS' ||
    filename === 'SHA256SUMS.asc' ||
    filename.endsWith('.blockmap') ||
    filename.endsWith('.yml') ||
    filename.endsWith('.yaml')
  ) {
    return false;
  }
  const lower = filename.toLowerCase();
  return RELEASE_EXTENSIONS.some((ext) => lower.endsWith(ext.toLowerCase()));
}

/**
 * Computes the lowercase hex SHA-256 digest of a buffer.
 */
export function computeSha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * Formats checksum entries into standard `sha256sum`-compatible LF-delimited text.
 */
export function formatChecksums(entries) {
  if (entries.length === 0) {
    return '';
  }
  const sorted = [...entries].sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  return `${sorted.map((entry) => `${entry.sha256}  ${entry.file}`).join('\n')}\n`;
}

/**
 * Collects sorted top-level release artifact filenames inside `distDir`.
 */
export async function collectReleaseArtifacts(distDir) {
  const dirents = await readdir(distDir, { withFileTypes: true });
  return dirents
    .filter((entry) => entry.isFile() && isReleaseArtifact(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Generates a deterministic SHA256SUMS manifest for release artifacts in `distDir`.
 */
export async function generateChecksumsFile(
  distDir,
  outputPath = join(distDir, 'SHA256SUMS'),
  options = {},
) {
  const allowEmpty = Boolean(options.allowEmpty);
  const files = await collectReleaseArtifacts(distDir);

  if (files.length === 0 && !allowEmpty) {
    throw new Error(`No release artifacts found in ${distDir}`);
  }

  const entries = await Promise.all(
    files.map(async (file) => {
      const content = await readFile(join(distDir, file));
      return {
        file,
        sha256: computeSha256(content),
      };
    }),
  );

  const formatted = formatChecksums(entries);
  await writeFile(outputPath, formatted, 'utf8');
  return { outputPath, entries };
}

function parseCliArgs(argv) {
  let distDir = 'dist';
  let outFile = null;
  let allowEmpty = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dir' && argv[i + 1]) {
      distDir = argv[++i];
    } else if (arg === '--out' && argv[i + 1]) {
      outFile = argv[++i];
    } else if (arg === '--allow-empty') {
      allowEmpty = true;
    } else if (!arg.startsWith('-')) {
      distDir = arg;
    }
  }

  const resolvedDir = resolve(process.cwd(), distDir);
  const resolvedOut = outFile ? resolve(process.cwd(), outFile) : join(resolvedDir, 'SHA256SUMS');
  return { distDir: resolvedDir, outFile: resolvedOut, allowEmpty };
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  const { distDir, outFile, allowEmpty } = parseCliArgs(process.argv.slice(2));
  generateChecksumsFile(distDir, outFile, { allowEmpty })
    .then(({ outputPath, entries }) => {
      console.log(`Generated ${entries.length} SHA-256 checksum(s) -> ${outputPath}`);
      for (const entry of entries) {
        console.log(`  ${entry.sha256}  ${entry.file}`);
      }
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    });
}
