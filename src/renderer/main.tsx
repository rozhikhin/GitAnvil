import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { SettingsWindowApp } from './features/settings/SettingsWindowApp';
import './styles/index.css';

const windowMode = new URLSearchParams(window.location.search).get('window');

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>{windowMode === 'settings' ? <SettingsWindowApp /> : <App />}</StrictMode>,
  );
}
