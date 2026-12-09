import type { GitAnvilApi } from '@shared/ipc/api';

declare global {
  interface Window {
    gitAnvil: GitAnvilApi;
  }
}

export {};
