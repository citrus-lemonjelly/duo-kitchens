import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createDuo } from './backend';
import { applyPrefs } from './prefs';
import './styles.css';

applyPrefs(); // theme and accent before the first paint

const duo = createDuo();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App duo={duo} />
  </StrictMode>,
);

// Offline support and notifications. Skipped on the dev server so edits always show up.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
