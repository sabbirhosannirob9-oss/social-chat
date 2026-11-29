export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export type InstallStatus = 'available' | 'unavailable' | 'installed';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<(canInstall: boolean) => void>();
let listenersInitialized = false;

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const displayMode =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone =
    'standalone' in navigator &&
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return displayMode || iosStandalone;
}

function notifyInstallListeners(): void {
  const available = Boolean(deferredPrompt) && !isStandalone();
  for (const listener of installListeners) listener(available);
}

export function isStandaloneApp(): boolean {
  return isStandalone();
}

export function canPromptInstall(): boolean {
  return Boolean(deferredPrompt) && !isStandalone();
}

export function getInstallStatus(): InstallStatus {
  if (isStandalone()) return 'installed';
  return canPromptInstall() ? 'available' : 'unavailable';
}

export function onInstallAvailabilityChange(
  callback: (canInstall: boolean) => void
): () => void {
  installListeners.add(callback);
  callback(canPromptInstall());
  return () => installListeners.delete(callback);
}

export function subscribeInstallStatus(
  callback: (status: InstallStatus) => void
): () => void {
  const update = (available: boolean) => {
    callback(isStandalone() ? 'installed' : available ? 'available' : 'unavailable');
  };
  installListeners.add(update);
  update(canPromptInstall());
  return () => installListeners.delete(update);
}

export function initPwaInstallPromptListener(): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleBeforeInstallPrompt = (event: Event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyInstallListeners();
  };
  const handleAppInstalled = () => {
    deferredPrompt = null;
    notifyInstallListeners();
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);

  return () => {
    window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.removeEventListener('appinstalled', handleAppInstalled);
    listenersInitialized = false;
  };
}

export async function promptPwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt || isStandalone()) return 'unavailable';
  const promptEvent = deferredPrompt;
  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === 'accepted') {
      deferredPrompt = null;
      notifyInstallListeners();
    }
    return choice.outcome;
  } catch {
    return 'unavailable';
  }
}

export async function installPWA(): Promise<boolean> {
  const result = await promptPwaInstall();
  return result === 'accepted';
}

export async function registerServiceWorker(
  swPath = '/sw.js'
): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register(swPath, { scope: '/' });
  } catch (error) {
    console.error('Service worker registration failed:', error);
    return null;
  }
}

/** Backwards-compatible entry point used by src/main.ts. */
export function initializePWA(): void {
  if (typeof window === 'undefined') return;
  void registerServiceWorker('/sw.js');
}
