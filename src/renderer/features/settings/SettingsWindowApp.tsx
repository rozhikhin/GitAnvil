import { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw, Settings, Type } from 'lucide-react';
import {
  DEFAULT_UI_FONT_SIZE,
  MAX_UI_FONT_SIZE,
  MIN_UI_FONT_SIZE,
  type ThemeMode,
  clampUiFontSize,
} from '@shared/ipc/schemas';
import { isErr } from '@shared/kernel/result';
import { useFontZoomShortcuts } from '../../hooks/useFontZoomShortcuts';
import { gitAnvilClient } from '../../services/gitAnvilClient';
import { applyUiFontSize } from '../../utils/fontSize';

/**
 * Standalone Settings window rendered when the renderer URL has `?window=settings`.
 */
export function SettingsWindowApp() {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [fontSize, setFontSize] = useState<number>(DEFAULT_UI_FONT_SIZE);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');
  const fontSizeRef = useRef(fontSize);
  const saveSeqRef = useRef(0);
  fontSizeRef.current = fontSize;

  useEffect(() => {
    document.title = 'Settings — GitAnvil';
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    applyUiFontSize(fontSize);
  }, [fontSize]);

  useEffect(() => {
    let active = true;
    void gitAnvilClient.getSettings().then((res) => {
      if (!active) return;
      if (!isErr(res)) {
        setTheme(res.value.theme);
        setFontSize(clampUiFontSize(res.value.uiFontSize));
      }
      setLoading(false);
    });

    const unsubscribe = gitAnvilClient.onSettingsChanged((settings) => {
      setTheme(settings.theme);
      setFontSize(clampUiFontSize(settings.uiFontSize));
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const commitFontSize = useCallback(async (nextSize: number) => {
    const clamped = clampUiFontSize(nextSize);
    fontSizeRef.current = clamped;
    setFontSize(clamped);
    applyUiFontSize(clamped);
    const seq = ++saveSeqRef.current;

    const res = await gitAnvilClient.setUiFontSize({ uiFontSize: clamped });
    if (seq !== saveSeqRef.current) return;
    if (isErr(res)) {
      setStatusMessage(res.error.message);
    } else {
      setStatusMessage(`Saved (${res.value}px)`);
    }
  }, []);

  const stepFontSize = useCallback(
    (delta: number) => {
      const target = clampUiFontSize(fontSizeRef.current + delta);
      if (target !== fontSizeRef.current) {
        void commitFontSize(target);
      }
    },
    [commitFontSize],
  );

  useFontZoomShortcuts({
    onStep: stepFontSize,
    onReset: () => void commitFontSize(DEFAULT_UI_FONT_SIZE),
  });

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <header
        className="flex shrink-0 items-center justify-between border-b px-4 py-2.5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <Settings size={15} style={{ color: 'var(--accent)' }} />
          <h1 className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
            Settings
          </h1>
        </div>
        <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
          {loading ? 'Loading...' : statusMessage || 'Changes apply live to all panels'}
        </span>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <nav
          aria-label="Settings sections"
          className="w-40 shrink-0 border-r p-2"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="flex items-center gap-2 rounded px-2.5 py-1.5 text-xs font-medium"
            style={{ backgroundColor: 'var(--bg-selection)', color: 'var(--text-strong)' }}
          >
            <Type size={13} />
            <span>Appearance</span>
          </div>
        </nav>

        <main className="min-w-0 flex-1 overflow-y-auto p-4">
          <section className="space-y-4">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
                Font Size (All Panels)
              </h2>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Adjust the global UI font size across all GitAnvil panels, trees, commit tables,
                diff viewers, and modals ({MIN_UI_FONT_SIZE}px – {MAX_UI_FONT_SIZE}px).
              </p>
            </div>

            <div
              className="space-y-3 rounded border p-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease font size"
                  disabled={fontSize <= MIN_UI_FONT_SIZE}
                  onClick={() => stepFontSize(-1)}
                  className="flex h-7 w-7 items-center justify-center rounded border hover:bg-[var(--bg-hover)] disabled:opacity-45"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <Minus size={13} />
                </button>

                <input
                  type="range"
                  aria-label="UI font size slider"
                  min={MIN_UI_FONT_SIZE}
                  max={MAX_UI_FONT_SIZE}
                  step={1}
                  value={fontSize}
                  onChange={(e) => void commitFontSize(Number(e.target.value))}
                  className="min-w-28 flex-1 accent-[var(--accent)]"
                />

                <button
                  type="button"
                  aria-label="Increase font size"
                  disabled={fontSize >= MAX_UI_FONT_SIZE}
                  onClick={() => stepFontSize(1)}
                  className="flex h-7 w-7 items-center justify-center rounded border hover:bg-[var(--bg-hover)] disabled:opacity-45"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <Plus size={13} />
                </button>

                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    aria-label="UI font size (px)"
                    min={MIN_UI_FONT_SIZE}
                    max={MAX_UI_FONT_SIZE}
                    value={fontSize}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) {
                        void commitFontSize(val);
                      }
                    }}
                    className="h-7 w-16 rounded border px-2 text-xs outline-none focus:border-[var(--accent)]"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-strong)',
                    }}
                  />
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    px
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void commitFontSize(DEFAULT_UI_FONT_SIZE)}
                  className="flex h-7 items-center gap-1 rounded border px-2 text-[11px] hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <RotateCcw size={11} />
                  <span>Reset ({DEFAULT_UI_FONT_SIZE}px)</span>
                </button>
              </div>

              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Tip: Hold <kbd className="font-mono-code">Ctrl</kbd> + scroll the mouse wheel (or
                press <kbd className="font-mono-code">Ctrl+=</kbd> /{' '}
                <kbd className="font-mono-code">Ctrl+-</kbd> /{' '}
                <kbd className="font-mono-code">Ctrl+0</kbd>) anywhere in GitAnvil to zoom text.
              </p>
            </div>

            <div
              className="rounded border p-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide"
                style={{ color: 'var(--text-secondary)' }}
              >
                Preview ({fontSize}px)
              </div>
              <div className="space-y-1 text-xs">
                <div style={{ color: 'var(--text-strong)' }}>
                  feat(workbench): scale typography across all GitAnvil panels
                </div>
                <div
                  className="rounded border px-2 py-1 font-mono-code text-[11px]"
                  style={{
                    backgroundColor: 'var(--diff-add-bg)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--diff-add-text)',
                  }}
                >
                  + const uiFontSize = {fontSize}; // px
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>

      <footer
        className="flex shrink-0 items-center justify-end border-t px-4 py-2"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          onClick={() => window.close()}
          className="rounded border px-3 py-1 text-xs hover:bg-[var(--bg-hover)]"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          Close
        </button>
      </footer>
    </div>
  );
}
