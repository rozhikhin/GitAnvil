// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsWindowApp } from '@renderer/features/settings/SettingsWindowApp';
import type { GitAnvilApi } from '@shared/ipc/api';
import type { WorkspaceSettingsDto } from '@shared/ipc/schemas';
import { ok } from '@shared/kernel/result';

function installSettingsBridge(initial: WorkspaceSettingsDto = { theme: 'dark', uiFontSize: 13 }) {
  let listener: ((settings: WorkspaceSettingsDto) => void) | null = null;
  const api = {
    getSettings: vi.fn().mockResolvedValue(ok(initial)),
    setUiFontSize: vi.fn().mockImplementation(({ uiFontSize }) => Promise.resolve(ok(uiFontSize))),
    onSettingsChanged: vi.fn((cb: (settings: WorkspaceSettingsDto) => void) => {
      listener = cb;
      return () => {
        listener = null;
      };
    }),
  } as unknown as GitAnvilApi;

  window.gitAnvil = api;
  return {
    api,
    emitSettingsChanged: (next: WorkspaceSettingsDto) => listener?.(next),
  };
}

describe('SettingsWindowApp', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.removeProperty('--ui-font-size');
    document.documentElement.style.removeProperty('--ui-font-scale');
  });

  it('loads settings, updates UI font size via slider, buttons, input, and Reset', async () => {
    const user = userEvent.setup();
    const { api } = installSettingsBridge({ theme: 'dark', uiFontSize: 13 });

    render(<SettingsWindowApp />);

    await waitFor(() => {
      expect(screen.getByLabelText('UI font size slider')).toHaveValue('13');
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--ui-font-size')).toBe('13px');
    expect(document.documentElement.style.getPropertyValue('--ui-font-scale')).toBe('1');

    // Increase via + button
    await user.click(screen.getByRole('button', { name: 'Increase font size' }));
    expect(api.setUiFontSize).toHaveBeenCalledWith({ uiFontSize: 14 });
    expect(document.documentElement.style.getPropertyValue('--ui-font-size')).toBe('14px');

    // Decrease via - button
    await user.click(screen.getByRole('button', { name: 'Decrease font size' }));
    expect(api.setUiFontSize).toHaveBeenCalledWith({ uiFontSize: 13 });

    // Change via slider
    fireEvent.change(screen.getByLabelText('UI font size slider'), { target: { value: '18' } });
    expect(api.setUiFontSize).toHaveBeenCalledWith({ uiFontSize: 18 });
    expect(document.documentElement.style.getPropertyValue('--ui-font-size')).toBe('18px');

    // Change via numeric input
    fireEvent.change(screen.getByLabelText('UI font size (px)'), { target: { value: '16' } });
    expect(api.setUiFontSize).toHaveBeenCalledWith({ uiFontSize: 16 });
    expect(document.documentElement.style.getPropertyValue('--ui-font-size')).toBe('16px');

    // Reset back to 13px
    await user.click(screen.getByRole('button', { name: /Reset/i }));
    expect(api.setUiFontSize).toHaveBeenCalledWith({ uiFontSize: 13 });
    expect(document.documentElement.style.getPropertyValue('--ui-font-size')).toBe('13px');
  });

  it('supports Ctrl + Mouse Wheel and live onSettingsChanged updates from main window', async () => {
    const { api, emitSettingsChanged } = installSettingsBridge({ theme: 'dark', uiFontSize: 13 });

    render(<SettingsWindowApp />);

    await waitFor(() => {
      expect(screen.getByLabelText('UI font size (px)')).toHaveValue(13);
    });

    const wheelUp = new WheelEvent('wheel', { deltaY: -120, ctrlKey: true, cancelable: true });
    await act(async () => {
      window.dispatchEvent(wheelUp);
    });
    expect(wheelUp.defaultPrevented).toBe(true);
    expect(api.setUiFontSize).toHaveBeenCalledWith({ uiFontSize: 14 });

    act(() => {
      emitSettingsChanged({ theme: 'light', uiFontSize: 19 });
    });
    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(document.documentElement.style.getPropertyValue('--ui-font-size')).toBe('19px');
      expect(screen.getByLabelText('UI font size (px)')).toHaveValue(19);
    });
  });
});
