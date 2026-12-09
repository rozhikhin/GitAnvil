import type { SubmoduleInfo, SubmoduleState } from '@core/repository/domain/entities/SubmoduleInfo';

interface GitModuleMeta {
  name: string;
  path?: string;
  url?: string;
}

function mapStatusChar(prefix: string): SubmoduleState {
  switch (prefix) {
    case '-':
      return 'uninitialized';
    case '+':
      return 'modified';
    case 'U':
      return 'conflict';
    default:
      return 'clean';
  }
}

function parseGitmodulesConfig(
  configOutput?: string,
): Map<string, { name: string; url: string | null }> {
  const byName = new Map<string, GitModuleMeta>();
  if (!configOutput) {
    return new Map();
  }

  const normalized = configOutput.replace(/\r\n/g, '\n');
  for (const line of normalized.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = /^submodule\.(.+)\.(path|url)\s+(.*)$/.exec(trimmed);
    if (!match?.[1] || !match[2]) continue;

    const rawName = match[1];
    const field = match[2];
    const value = (match[3] ?? '').trim();
    const existing = byName.get(rawName) ?? { name: rawName };
    if (field === 'path') {
      existing.path = value.replace(/\\/g, '/').replace(/\/+$/, '');
    } else if (field === 'url') {
      existing.url = value;
    }
    byName.set(rawName, existing);
  }

  const byPath = new Map<string, { name: string; url: string | null }>();
  for (const meta of byName.values()) {
    if (meta.path) {
      byPath.set(meta.path, {
        name: meta.name,
        url: meta.url ?? null,
      });
    }
  }
  return byPath;
}

/**
 * Parses `git submodule status` output and optional `.gitmodules` config metadata.
 */
export function parseGitSubmoduleStatus(
  statusOutput: string,
  gitmodulesConfigOutput?: string,
): SubmoduleInfo[] {
  const metaByPath = parseGitmodulesConfig(gitmodulesConfigOutput);
  const results: SubmoduleInfo[] = [];
  const normalized = statusOutput.replace(/\r\n/g, '\n');

  for (const line of normalized.split('\n')) {
    if (!line.trim()) continue;
    const match = /^([ +-U])([0-9a-fA-F]{40})\s+(.+?)(?:\s+\(([^)]+)\))?$/.exec(line);
    if (!match?.[1] || !match[2] || !match[3]) {
      continue;
    }

    const prefix = match[1];
    const commitHash = match[2];
    const path = match[3].trim().replace(/\\/g, '/');
    const describe = match[4]?.trim() ?? null;
    const meta = metaByPath.get(path);
    const defaultName = path.split('/').filter(Boolean).pop() ?? path;

    results.push({
      name: meta?.name ?? defaultName,
      path,
      url: meta?.url ?? null,
      commitHash,
      shortHash: commitHash.slice(0, 7),
      state: mapStatusChar(prefix),
      describe,
    });
  }

  return results;
}
