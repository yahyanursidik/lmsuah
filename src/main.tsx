import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import './index.css';
import App from './App';

const root = document.getElementById('root')!;
const app = <StrictMode><App /></StrictMode>;
const starter = root.querySelector('[data-home-starter]');

function mount() {
  if (!starter) {
    createRoot(root).render(app);
    return;
  }

  const focused = document.activeElement;
  const focusId = focused && starter.contains(focused) ? focused.id : '';
  const draft = starter.querySelector<HTMLInputElement>('#home-search');
  const search = draft?.value;
  const selection = draft && draft === focused ? [draft.selectionStart, draft.selectionEnd] as const : null;
  flushSync(() => createRoot(root).render(app));

  const input = document.querySelector<HTMLInputElement>('#home-search');
  if (input && search) input.value = search;
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  if (input && selection?.[0] != null && selection[1] != null) input.setSelectionRange(...selection);
}

const stylesheet = document.querySelector<HTMLLinkElement>('link[data-home-stylesheet]');
if (stylesheet?.media === 'print') {
  // Keep the rendered hero visible until the full application styles arrive.
  stylesheet.addEventListener('load', mount, { once: true });
  stylesheet.addEventListener('error', mount, { once: true });
} else {
  mount();
}
