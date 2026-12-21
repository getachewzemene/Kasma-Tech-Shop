import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useShop } from '../context/ShopContext';
import { 
  isTelegramWebApp, 
  showTelegramBackButton, 
  hideTelegramBackButton, 
  showTelegramMainButton, 
  hideTelegramMainButton, 
  triggerHaptic,
  syncTelegramTheme,
  setTelegramClosingConfirmation,
  setTelegramVerticalSwipesDisabled,
  getTelegramStartParam
} from '../utils/telegramWebApp';

/**
 * useTelegramMiniAppSync
 * Synchronizes Telegram Mini App native controls (BackButton, MainButton, Theme, Closing Confirmation, Swipes)
 * with the active React Router route, cart state, and user actions.
 */
export function useTelegramMiniAppSync() {
  const location = useLocation();
  const navigate = useNavigate();
  const { cart, cartSubtotal, language } = useShop();

  const isTMA = isTelegramWebApp();
  const deepLinkHandledRef = useRef(false);

  // 0. Handle Telegram Mini App deep-link start_param (e.g. ?startapp=product_123)
  useEffect(() => {
    if (deepLinkHandledRef.current) return;
    const param = getTelegramStartParam();
    if (!param) return;
    deepLinkHandledRef.current = true;

    if (param.startsWith('product_')) {
      const id = param.slice('product_'.length);
      if (id) navigate(`/product/${encodeURIComponent(id)}`, { replace: true });
    } else if (param.startsWith('tracking_')) {
      const orderId = param.slice('tracking_'.length);
      if (orderId) navigate(`/tracking/${encodeURIComponent(orderId)}`, { replace: true });
    } else if (param === 'tracking') {
      navigate('/tracking', { replace: true });
    } else if (param === 'cart') {
      navigate('/cart', { replace: true });
    } else if (param === 'deals' || param.startsWith('deal_')) {
      navigate('/?category=deals', { replace: true });
    }
  }, [navigate]);

  // 1. Sync Telegram colorScheme <-> app dark mode & disable accidental vertical swipe-to-close
  useEffect(() => {
    if (!isTMA) return;

    const tg = window.Telegram?.WebApp;
    setTelegramVerticalSwipesDisabled(true);

    const applyTelegramColorScheme = () => {
      if (!tg?.colorScheme) return;
      const shouldBeDark = tg.colorScheme === 'dark';
      document.documentElement.classList.toggle('dark', shouldBeDark);
      syncTelegramTheme(shouldBeDark);
    };

    // Sync on mount from current app theme if Telegram colorScheme isn't set
    if (tg?.colorScheme) {
      applyTelegramColorScheme();
    } else {
      syncTelegramTheme(document.documentElement.classList.contains('dark'));
    }

    tg?.onEvent?.('themeChanged', applyTelegramColorScheme);

    // Mirror in-app light/dark toggle back to Telegram chrome colors
    const observer = new MutationObserver(() => {
      syncTelegramTheme(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      tg?.offEvent?.('themeChanged', applyTelegramColorScheme);
      observer.disconnect();
    };
  }, [isTMA]);

  // 2. Smart Closing Confirmation: only prompt when on /checkout or cart has items
  useEffect(() => {
    if (!isTMA) return;
    const isCheckout = location.pathname.startsWith('/checkout');
    const hasCartItems = cart.length > 0;
    setTelegramClosingConfirmation(isCheckout || hasCartItems);

    return () => {
      setTelegramClosingConfirmation(false);
    };
  }, [location.pathname, cart.length, isTMA]);

  // 3. Synchronize Telegram Native BackButton with React Router History
  useEffect(() => {
    if (!isTMA) return;

    if (location.pathname !== '/' && location.pathname !== '') {
      showTelegramBackButton(() => {
        triggerHaptic('light');
        if (window.history.length > 1) {
          navigate(-1);
        } else {
          navigate('/');
        }
      });
    } else {
      hideTelegramBackButton();
    }

    return () => {
      hideTelegramBackButton();
    };
  }, [location.pathname, navigate, isTMA]);

  // 4. Synchronize Telegram Native MainButton with Cart & Route State + bottom nav clearance class
  useEffect(() => {
    if (!isTMA) {
      document.body.classList.remove('tma-main-btn-active');
      return;
    }

    const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    const totalETB = cartSubtotal;
    let isMainBtnActive = false;

    if (location.pathname === '/cart') {
      if (itemCount > 0) {
        isMainBtnActive = true;
        showTelegramMainButton({
          text: language === 'en'
            ? `PROCEED TO CHECKOUT (${totalETB.toLocaleString()} ETB)`
            : `ወደ ክፍያ ቀጥል (${totalETB.toLocaleString()} ብር)`,
          onClick: () => {
            triggerHaptic('medium');
            navigate('/checkout');
          },
          color: '#0052FF'
        });
      } else {
        hideTelegramMainButton();
      }
    } else if (
      location.pathname === '/' ||
      location.pathname.startsWith('/catalog') ||
      location.pathname.startsWith('/product/')
    ) {
      if (itemCount > 0) {
        isMainBtnActive = true;
        showTelegramMainButton({
          text: language === 'en'
            ? `VIEW CART (${itemCount} • ${totalETB.toLocaleString()} ETB)`
            : `ጋሪ ተመልከት (${itemCount} • ${totalETB.toLocaleString()} ብር)`,
          onClick: () => {
            triggerHaptic('light');
            navigate('/cart');
          },
          color: '#0052FF'
        });
      } else {
        hideTelegramMainButton();
      }
    } else {
      hideTelegramMainButton();
    }

    document.body.classList.toggle('tma-main-btn-active', isMainBtnActive);

    return () => {
      hideTelegramMainButton();
      document.body.classList.remove('tma-main-btn-active');
    };
  }, [location.pathname, cart, cartSubtotal, language, navigate, isTMA]);

  return { isTMA };
}
