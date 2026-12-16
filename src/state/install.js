// Offline support and "add to home screen".
import { useSyncExternalStore } from 'react';

let prompt = null;
const subs = new Set();
const ping = () => subs.forEach((f) => f());

export function setupInstall() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
  // Chrome and Android offer installing; keep the offer so the Settings button can use it.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    prompt = e;
    ping();
  });
  window.addEventListener('appinstalled', () => {
    prompt = null;
    ping();
  });
}

export const useCanInstall = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => !!prompt,
  );

export async function installApp() {
  if (!prompt) return false;
  prompt.prompt();
  const { outcome } = await prompt.userChoice;
  prompt = null;
  ping();
  return outcome === 'accepted';
}
