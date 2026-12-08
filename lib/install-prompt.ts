import { useSyncExternalStore } from 'react';

/** Événement Chromium (Android, ordinateur) : non standard, donc absent des types du DOM. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * installed : ouverte depuis l'écran d'accueil. available : le navigateur propose l'installation.
 * ios : Safari n'a pas d'invite, l'ajout passe par le menu Partager. unavailable : rien à proposer.
 */
export type InstallState = 'installed' | 'available' | 'ios' | 'unavailable';

let deferred: InstallPromptEvent | null = null;
let capturing = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/**
 * Appelé au chargement du bundle, avant l'hydratation : Chrome n'émet beforeinstallprompt qu'une fois
 * par page. On garde l'événement sans preventDefault, pour laisser aussi l'invite du navigateur.
 */
export function captureInstallPrompt(): void {
  if (capturing || typeof window === 'undefined') return;
  capturing = true;
  window.addEventListener('beforeinstallprompt', (event) => { deferred = event as InstallPromptEvent; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; emit(); });
}

const standaloneQuery = '(display-mode: standalone)';

export function installState(env: { standalone: boolean; promptReady: boolean; userAgent: string; touchMac: boolean }): InstallState {
  if (env.standalone) return 'installed';
  if (env.promptReady) return 'available';
  return /iphone|ipad|ipod/i.test(env.userAgent) || env.touchMac ? 'ios' : 'unavailable';
}

function snapshot(): InstallState {
  return installState({
    standalone: window.matchMedia(standaloneQuery).matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    promptReady: deferred !== null,
    userAgent: navigator.userAgent,
    // iPadOS se présente comme un Mac ; seul l'écran tactile le trahit.
    touchMac: /macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1,
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = window.matchMedia(standaloneQuery);
  media.addEventListener('change', listener);
  return () => { listeners.delete(listener); media.removeEventListener('change', listener); };
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, snapshot, () => 'unavailable');
}

/** L'invite ne sert qu'une fois : elle disparaît quelle que soit la réponse. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred;
  if (!event) return false;
  deferred = null;
  emit();
  await event.prompt();
  return (await event.userChoice).outcome === 'accepted';
}
