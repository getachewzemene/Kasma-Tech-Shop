/**
 * PWA Service Worker Registration & Installation Helper
 * Optimized for mobile & tablet browser environments (Android, iOS Safari, iPadOS, Chrome, Edge)
 */

export interface PwaStatus {
  isInstalled: boolean;
  canInstall: boolean;
  isIOS: boolean;
}

let deferredPrompt: any = null;
const installListeners = new Set<(canInstall: boolean) => void>();
let waitingWorker: ServiceWorker | null = null;
const updateListeners = new Set<(hasUpdate: boolean) => void>();

/**
 * Registers the Service Worker on window load
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        if (import.meta.env.DEV) {
          console.log('[PWA ACTIVE] AddisBay Service Worker registered successfully with scope:', registration.scope);
        }

        if (registration.waiting && navigator.serviceWorker.controller) {
          waitingWorker = registration.waiting;
          updateListeners.forEach((listener) => listener(true));
        }

        // Check for updates
        registration.onupdatefound = () => {
          const installingWorker = registration.installing;
          if (installingWorker) {
            installingWorker.onstatechange = () => {
              if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                waitingWorker = installingWorker;
                updateListeners.forEach((listener) => listener(true));
                if (import.meta.env.DEV) {
                  console.log('[PWA UPDATE] New version available.');
                }
              }
            };
          }
        };
      })
      .catch((error) => {
        console.warn('[PWA REGISTRATION NOTICE] Service worker registration notice:', error);
      });
  });

  // Listen for beforeinstallprompt event on Android / Chrome / Edge
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    // Prevent default mini-infobar
    e.preventDefault();
    deferredPrompt = e;
    installListeners.forEach((listener) => listener(true));
  });

  // Detect when app was successfully installed
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installListeners.forEach((listener) => listener(false));
    if (import.meta.env.DEV) {
      console.log('[PWA INSTALLED] AddisBay was added to Home Screen.');
    }
  });
}

/**
 * Checks if the current browser window is already running in standalone PWA mode
 */
export function isPwaStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
  const isIosStandalone = (window.navigator as any).standalone === true;
  return isStandalone || isIosStandalone;
}

/**
 * Detects if user device is iOS Safari (iPhone / iPad)
 */
export function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const userAgent = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(userAgent) && !(window as any).MSStream;
}

/**
 * Detects if user is running inside an in-app browser WebView (Telegram, Instagram, Facebook, Messenger)
 * where Safari/Chrome's native "Add to Home Screen" is blocked until opened in real Safari.
 */
export function isInAppBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|Telegram|Line|Twitter|MicroMessenger/i.test(ua);
}

/**
 * Triggers the native browser PWA Install prompt
 */
export async function triggerPwaInstall(): Promise<{ outcome: 'accepted' | 'dismissed' | 'unsupported' }> {
  if (!deferredPrompt) {
    return { outcome: 'unsupported' };
  }

  try {
    deferredPrompt.prompt();
    const choiceResult = await deferredPrompt.userChoice;
    deferredPrompt = null;
    installListeners.forEach((listener) => listener(false));
    return { outcome: choiceResult.outcome };
  } catch (err) {
    console.warn('Install prompt failed:', err);
    return { outcome: 'unsupported' };
  }
}

/**
 * Subscribe to installability state changes
 */
export function subscribeToInstallPrompt(callback: (canInstall: boolean) => void): () => void {
  installListeners.add(callback);
  callback(Boolean(deferredPrompt));
  return () => {
    installListeners.delete(callback);
  };
}

/**
 * Subscribe to Service Worker update-available notifications
 */
export function subscribeToUpdateAvailable(callback: (hasUpdate: boolean) => void): () => void {
  updateListeners.add(callback);
  callback(Boolean(waitingWorker));
  return () => {
    updateListeners.delete(callback);
  };
}

/**
 * Activates a waiting Service Worker update and reloads cleanly
 */
export function applyPwaUpdate(): void {
  if (waitingWorker) {
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    waitingWorker = null;
  }
  window.location.reload();
}
