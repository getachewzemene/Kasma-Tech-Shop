/**
 * Env-gated Meta Pixel helper for Facebook / Instagram catalog retargeting.
 * Zero network cost when VITE_META_PIXEL_ID is not configured.
 */

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
      push?: (...args: unknown[]) => void;
    };
    _fbq?: unknown;
  }
}

const PIXEL_ID = (import.meta.env.VITE_META_PIXEL_ID || '').trim();
let initialized = false;

export function initMetaPixel(): void {
  if (initialized || !PIXEL_ID || typeof window === 'undefined') return;
  initialized = true;

  const fbqFn: Window['fbq'] = function (...args: unknown[]) {
    if (fbqFn?.callMethod) {
      fbqFn.callMethod(...args);
    } else {
      fbqFn?.queue?.push(args);
    }
  };
  fbqFn.push = fbqFn;
  fbqFn.loaded = true;
  fbqFn.version = '2.0';
  fbqFn.queue = [];
  window.fbq = fbqFn;
  if (!window._fbq) window._fbq = fbqFn;

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);

  window.fbq('init', PIXEL_ID);
  window.fbq('track', 'PageView');
}

export function trackMetaViewContent(product: { id: string; nameEn?: string; price?: number }): void {
  if (!PIXEL_ID || typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'ViewContent', {
    content_ids: [product.id],
    content_name: product.nameEn || product.id,
    content_type: 'product',
    value: Number(product.price || 0),
    currency: 'ETB'
  });
}

export function trackMetaAddToCart(product: { id: string; nameEn?: string; price?: number }, quantity = 1): void {
  if (!PIXEL_ID || typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'AddToCart', {
    content_ids: [product.id],
    content_name: product.nameEn || product.id,
    content_type: 'product',
    value: Number(product.price || 0) * quantity,
    currency: 'ETB'
  });
}

export function trackMetaPurchase(orderId: string, productIds: string[], totalEtb: number): void {
  if (!PIXEL_ID || typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'Purchase', {
    order_id: orderId,
    content_ids: productIds,
    content_type: 'product',
    value: Number(totalEtb || 0),
    currency: 'ETB'
  });
}
