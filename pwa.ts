/**
 * PWA Service Worker Registration & Online Update Management
 * - Enables 100% offline access to the application
 * - Automatically checks the server for updates whenever internet connectivity is detected
 * - Prompts or auto-reloads to the latest version immediately
 */
// @ts-ignore
import { registerSW } from 'virtual:pwa-register';

let updateSWFunction: ((reloadPage?: boolean) => Promise<void>) | null = null;
let currentRegistration: ServiceWorkerRegistration | null = null;
let isRefreshing = false;

export function initPWA() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  // Reload the page automatically when a new Service Worker activates and takes control
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!isRefreshing) {
      isRefreshing = true;
      console.log('PWA Service Worker updated. Reloading with newest HTML and JS...');
      window.location.reload();
    }
  });

  // Register Google Workbox Service Worker with autoUpdate
  updateSWFunction = registerSW({
    immediate: true,
    onRegisteredSW(swUrl: string, registration: ServiceWorkerRegistration | undefined) {
      if (registration) {
        currentRegistration = registration;

        // Proactively check for newer versions every 2 minutes when online
        setInterval(() => {
          if (navigator.onLine && registration) {
            registration.update().catch(() => {});
          }
        }, 2 * 60 * 1000);
      }
    },
    onNeedRefresh() {
      // New version downloaded in background by Workbox
      console.log('New version downloaded from dist. Activating immediately...');
      if (updateSWFunction) {
        updateSWFunction(true);
      }
    },
    onOfflineReady() {
      console.log('Roya Nova: Application is 100% ready for offline usage.');
    },
  });

  // Check for updates as soon as the user reconnects to the network
  window.addEventListener('online', () => {
    console.log('Internet connection restored. Fetching latest version from server...');
    if (currentRegistration) {
      currentRegistration.update().then(() => {
        console.log('Update verification completed on reconnection.');
      }).catch((err) => {
        console.warn('Update check failed:', err);
      });
    } else if (updateSWFunction) {
      updateSWFunction(true);
    }
  });

  // Check for updates whenever the tab/window comes into focus
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && navigator.onLine && currentRegistration) {
      currentRegistration.update().catch(() => {});
    }
  });
}

/**
 * Manually checks the server for the latest version
 */
export async function checkForUpdate(): Promise<boolean> {
  if (!navigator.onLine) return false;
  if (currentRegistration) {
    try {
      await currentRegistration.update();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
