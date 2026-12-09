/**
 * Compact file path label displaying the filename prominently first
 * followed by a muted parent directory path so truncation never hides the filename.
 */
export function FilePathLabel({ path }: { path: string }) {
  const normalized = path.replace(/\\/g, '/');
  const slashIdx = normalized.lastIndexOf('/');
  const fileName = slashIdx === -1 ? normalized : normalized.slice(slashIdx + 1);
  const dirName = slashIdx === -1 ? '' : normalized.slice(0, slashIdx);

  return (
    <span className="flex min-w-0 items-baseline gap-1.5 truncate font-mono-code text-[11px]">
      <span className="shrink-0 font-medium" style={{ color: 'var(--text-strong)' }}>
        {fileName}
      </span>
      {dirName && (
        <span className="truncate text-[10px]" style={{ color: 'var(--text-muted)' }}>
          {dirName}
        </span>
      )}
    </span>
  );
}
