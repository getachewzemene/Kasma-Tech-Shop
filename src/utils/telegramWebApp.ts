// Telegram Web Apps SDK Integration Utility
// Documentation: https://core.telegram.org/bots/webapps

export interface TelegramWebAppUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

export interface TelegramWebAppInitData {
  query_id?: string;
  user?: TelegramWebAppUser;
  receiver?: TelegramWebAppUser;
  start_param?: string;
  auth_date?: number;
  hash?: string;
}

export interface TelegramWebAppThemeParams {
  bg_color?: string;
  text_color?: string;
  hint_color?: string;
  link_color?: string;
  button_color?: string;
  button_text_color?: string;
  secondary_bg_color?: string;
}

export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: TelegramWebAppInitData;
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: TelegramWebAppThemeParams;
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  headerColor: string;
  backgroundColor: string;
  isClosingConfirmationEnabled: boolean;
  
  ready: () => void;
  expand: () => void;
  close: () => void;
  enableClosingConfirmation: () => void;
  disableClosingConfirmation: () => void;
  
  sendData: (data: string) => void;
  openLink: (url: string, options?: { try_instant_view?: boolean }) => void;
  openTelegramLink: (url: string) => void;
  openInvoice: (url: string, callback?: (status: string) => void) => void;
  
  showPopup: (
    params: {
      title?: string;
      message: string;
      buttons?: Array<{ id?: string; type?: 'default' | 'ok' | 'close' | 'cancel' | 'destructive'; text?: string }>;
    },
    callback?: (buttonId: string) => void
  ) => void;
  showAlert: (message: string, callback?: () => void) => void;
  showConfirm: (message: string, callback?: (confirmed: boolean) => void) => void;
  
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
  hapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
  
  MainButton: {
    text: string;
    color: string;
    textColor: string;
    isVisible: boolean;
    isActive: boolean;
    isProgressVisible: boolean;
    setText: (text: string) => void;
    onClick: (callback: () => void) => void;
    offClick: (callback: () => void) => void;
    show: () => void;
    hide: () => void;
    enable: () => void;
    disable: () => void;
    showProgress: (leaveActive?: boolean) => void;
    hideProgress: () => void;
  };

  BackButton: {
    isVisible: boolean;
    onClick: (callback: () => void) => void;
    offClick: (callback: () => void) => void;
    show: () => void;
    hide: () => void;
  };

  setHeaderColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  disableVerticalSwipes?: () => void;
  enableVerticalSwipes?: () => void;
  requestContact?: (callback: (sent: boolean, response?: { responseUnsafe?: { contact?: { phone_number?: string } } }) => void) => void;
  
  onEvent?: (eventType: 'themeChanged' | 'viewportChanged' | 'mainButtonClicked' | 'backButtonClicked' | 'settingsButtonClicked' | 'invoiceClosed', callback: () => void) => void;
  offEvent?: (eventType: 'themeChanged' | 'viewportChanged' | 'mainButtonClicked' | 'backButtonClicked' | 'settingsButtonClicked' | 'invoiceClosed', callback: () => void) => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp: TelegramWebApp;
    };
  }
}

/**
 * Initializes the Telegram WebApp SDK if running inside Telegram.
 */
export function initTelegramWebApp(): (TelegramWebApp & { user?: TelegramWebAppUser }) | null {
  if (typeof window === 'undefined') return null;

  const tg = window.Telegram?.WebApp;
  if (!tg) {
    if (import.meta.env.DEV) {
      console.log('[Telegram SDK] WebApp SDK script running in standard browser context.');
    }
    return null;
  }

  try {
    // Notify Telegram that the app is ready and expand to full viewport
    tg.ready();
    tg.expand();

    // Match AddisBay Navy (#0B1D33) or Light (#FFFFFF) header, background, and bottom bar
    const isDark = tg.colorScheme
      ? tg.colorScheme === 'dark'
      : document.documentElement.classList.contains('dark');
    syncTelegramTheme(isDark);

    // Prevent accidental swipe-down dismissals while scrolling drawers/modals
    setTelegramVerticalSwipesDisabled(true);

    if (import.meta.env.DEV) {
      console.log(`[Telegram SDK] Initialized inside Telegram v${tg.version} (${tg.platform})`);
    }
    
    // Attach user convenience reference
    const user = tg.initDataUnsafe?.user;
    return Object.assign(tg, { user });
  } catch (err) {
    console.warn('[Telegram SDK] Initialization warning:', err);
    return tg;
  }
}

/** Alias for initTelegramWebApp */
export const initTelegramMiniApp = initTelegramWebApp;

/**
 * Helper to check if the app is executing inside Telegram Mini App viewport
 */
export function isTelegramWebApp(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.Telegram?.WebApp && (window.Telegram.WebApp.initData !== '' || !!window.Telegram.WebApp.initDataUnsafe?.user));
}

/** Alias for isTelegramWebApp */
export const isTelegramMiniApp = isTelegramWebApp;

/**
 * Get Telegram user information if available from initDataUnsafe
 */
export function getTelegramUser(): TelegramWebAppUser | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp?.initDataUnsafe?.user || null;
}

/**
 * Get Telegram raw initData string
 */
export function getTelegramInitData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData || '';
}

/**
 * Retrieve Telegram Mini App start_param for deep linking
 * (e.g. https://t.me/YourBot/shop?startapp=product_123)
 */
export function getTelegramStartParam(): string {
  if (typeof window === 'undefined') return '';
  const fromInitData = (window.Telegram?.WebApp?.initDataUnsafe as { start_param?: string } | undefined)?.start_param;
  if (fromInitData) return fromInitData.trim();
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('tgWebAppStartParam') || params.get('startapp') || '').trim();
  } catch {
    return '';
  }
}

/**
 * One-tap Telegram native phone sharing (requestContact)
 * Resolves to normalized phone number (e.g. "+2519...") or null if cancelled/unsupported.
 */
export function requestTelegramContact(): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(null);
      return;
    }
    const tg = window.Telegram?.WebApp;
    if (!tg?.requestContact) {
      resolve(null);
      return;
    }
    try {
      tg.requestContact((sent, response) => {
        if (!sent) {
          resolve(null);
          return;
        }
        const raw = response?.responseUnsafe?.contact?.phone_number?.trim();
        if (!raw) {
          resolve(null);
          return;
        }
        resolve(raw.startsWith('+') ? raw : `+${raw}`);
      });
    } catch {
      resolve(null);
    }
  });
}

/**
 * Sync Telegram Mini App chrome (header, background, bottom bar) with AddisBay theme
 */
export function syncTelegramTheme(isDark: boolean): void {
  if (typeof window === 'undefined') return;
  const tg = window.Telegram?.WebApp;
  if (!tg) return;
  const color = isDark ? '#0B1D33' : '#FFFFFF';
  try {
    tg.setHeaderColor?.(color);
    tg.setBackgroundColor?.(color);
    tg.setBottomBarColor?.(color);
  } catch {
    // Ignore on older Telegram clients that don't support these colors
  }
}

/**
 * Dynamically enable/disable closing confirmation (e.g. only on checkout or non-empty cart)
 */
export function setTelegramClosingConfirmation(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  const tg = window.Telegram?.WebApp;
  if (!tg) return;
  try {
    if (enabled) {
      tg.enableClosingConfirmation?.();
    } else {
      tg.disableClosingConfirmation?.();
    }
  } catch {
    // Unsupported in older WebApp SDK versions
  }
}

/**
 * Safely disable/enable accidental vertical swipe-to-close gestures inside TMA
 */
export function setTelegramVerticalSwipesDisabled(disabled: boolean): void {
  if (typeof window === 'undefined') return;
  const tg = window.Telegram?.WebApp;
  if (!tg) return;
  try {
    if (disabled) {
      tg.disableVerticalSwipes?.();
    } else {
      tg.enableVerticalSwipes?.();
    }
  } catch {
    // Unsupported in older WebApp SDK versions
  }
}

/**
 * Trigger Haptic Feedback
 */
export function triggerHaptic(type: 'success' | 'warning' | 'error' | 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'light') {
  if (typeof window === 'undefined') return;
  const webApp = window.Telegram?.WebApp;
  const haptic = webApp?.HapticFeedback || webApp?.hapticFeedback;
  if (!haptic) return;
  if (type === 'success' || type === 'warning' || type === 'error') {
    haptic.notificationOccurred(type);
  } else {
    haptic.impactOccurred(type);
  }
}

/**
 * Main Button & Back Button Singleton Handlers to prevent duplicate event listeners
 */
let activeMainButtonHandler: (() => void) | null = null;
let activeBackButtonHandler: (() => void) | null = null;

/**
 * Main Button Helpers for Telegram Native Bottom Bar
 */
export interface TelegramMainButtonParams {
  text: string;
  onClick: () => void;
  color?: string;
  textColor?: string;
  isProgress?: boolean;
}

export function showTelegramMainButton(
  paramsOrText: TelegramMainButtonParams | string,
  onClick?: () => void,
  color?: string
) {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.MainButton) return;
  
  const mb = window.Telegram.WebApp.MainButton;
  let text = '';
  let handler = onClick;
  let btnColor = color || '#0052FF';
  let isProgress = false;

  if (typeof paramsOrText === 'object' && paramsOrText !== null) {
    text = paramsOrText.text;
    handler = paramsOrText.onClick;
    if (paramsOrText.color) btnColor = paramsOrText.color;
    if (paramsOrText.isProgress) isProgress = paramsOrText.isProgress;
  } else if (typeof paramsOrText === 'string') {
    text = paramsOrText;
  }

  // Safely detach previous handler if any
  if (activeMainButtonHandler && mb.offClick) {
    mb.offClick(activeMainButtonHandler);
    activeMainButtonHandler = null;
  }

  if (text) mb.setText(text);
  if (btnColor) mb.color = btnColor;
  if (handler) {
    activeMainButtonHandler = handler;
    mb.onClick(handler);
  }
  if (isProgress) {
    mb.showProgress(true);
  } else {
    mb.hideProgress();
  }
  mb.show();
  mb.enable();
}

export function hideTelegramMainButton() {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.MainButton) return;
  const mb = window.Telegram.WebApp.MainButton;
  if (activeMainButtonHandler && mb.offClick) {
    mb.offClick(activeMainButtonHandler);
    activeMainButtonHandler = null;
  }
  mb.hide();
}

export function setTelegramMainButtonProgress(show: boolean) {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.MainButton) return;
  const mb = window.Telegram.WebApp.MainButton;
  if (show) {
    mb.showProgress(true);
  } else {
    mb.hideProgress();
  }
}

/**
 * Back Button Helpers
 */
export function showTelegramBackButton(onClick: () => void) {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.BackButton) return;
  const bb = window.Telegram.WebApp.BackButton;
  if (activeBackButtonHandler && bb.offClick) {
    bb.offClick(activeBackButtonHandler);
    activeBackButtonHandler = null;
  }
  activeBackButtonHandler = onClick;
  bb.onClick(onClick);
  bb.show();
}

export function hideTelegramBackButton() {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.BackButton) return;
  const bb = window.Telegram.WebApp.BackButton;
  if (activeBackButtonHandler && bb.offClick) {
    bb.offClick(activeBackButtonHandler);
    activeBackButtonHandler = null;
  }
  bb.hide();
}

/**
 * Close Telegram Mini App
 */
export function closeTelegramMiniApp() {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.close) return;
  window.Telegram.WebApp.close();
}

/**
 * Subscribe to Telegram client colorScheme changes
 */
export function subscribeTelegramThemeChange(callback: (colorScheme: 'light' | 'dark') => void): () => void {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.onEvent) return () => {};
  const handler = () => {
    callback(window.Telegram!.WebApp.colorScheme || 'light');
  };
  window.Telegram.WebApp.onEvent('themeChanged', handler);
  return () => {
    window.Telegram?.WebApp?.offEvent?.('themeChanged', handler);
  };
}

/**
 * Telegram Native Alert & Confirm Popups
 */
export function showTelegramAlert(message: string, callback?: () => void) {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.showAlert) {
    alert(message);
    if (callback) callback();
    return;
  }
  window.Telegram.WebApp.showAlert(message, callback);
}

export function showTelegramConfirm(message: string, callback?: (confirmed: boolean) => void) {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.showConfirm) {
    const result = window.confirm(message);
    if (callback) callback(result);
    return;
  }
  window.Telegram.WebApp.showConfirm(message, callback);
}

export function showTelegramPopup(
  title: string,
  message: string,
  buttons?: Array<{ id?: string; type?: 'default' | 'ok' | 'close' | 'cancel' | 'destructive'; text?: string }>,
  callback?: (buttonId: string) => void
) {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.showPopup) {
    alert(`${title ? title + '\n' : ''}${message}`);
    if (callback) callback('ok');
    return;
  }
  window.Telegram.WebApp.showPopup({ title, message, buttons }, callback);
}

/**
 * Send Data back to Telegram Bot
 */
export function sendTelegramData(data: object | string) {
  if (typeof window === 'undefined' || !window.Telegram?.WebApp?.sendData) return;
  const payload = typeof data === 'string' ? data : JSON.stringify(data);
  window.Telegram.WebApp.sendData(payload);
}

