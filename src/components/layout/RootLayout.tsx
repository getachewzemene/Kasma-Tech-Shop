import React, { Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { MobileBottomNav } from './MobileBottomNav';
const UserProfileView = React.lazy(() => import('../UserProfileView').then(m => ({ default: m.UserProfileView })));
const MyOrdersView = React.lazy(() => import('../MyOrdersView').then(m => ({ default: m.MyOrdersView })));
import { PwaInstallPrompt } from '../pwa/PwaInstallPrompt';
import { ResponsiveDeviceTester } from '../dev/ResponsiveDeviceTester';
import { FloatingSupportHub } from '../common/FloatingSupportHub';
import { OfflineConnectionNotice } from '../common/OfflineConnectionNotice';
import { useShop } from '../../context/ShopContext';
import { useTelegramMiniAppSync } from '../../hooks/useTelegramMiniAppSync';

export const RootLayout: React.FC = () => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const {
    language,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    customerEmail,
    setCustomerEmail,
    isCustomerLoggedIn,
    loginCustomer,
    loginWithSocial,
    logoutCustomer,
    addresses,
    addAddress,
    deleteAddress,
    setDefaultAddress,
    paymentMethods,
    addPaymentMethod,
    deletePaymentMethod,
    setDefaultPaymentMethod,
    kasmaPoints,
    addPoints,
    pointsLogs,
    redeemReward,
    orders,
    offlineOrders,
    showToast
  } = useShop();

  const location = useLocation();
  const { isTMA } = useTelegramMiniAppSync();
  const isHiddenRoute =
    location.pathname.startsWith('/checkout') ||
    location.pathname.startsWith('/courier') ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/merchant');

  return (
      <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 font-sans antialiased selection:bg-[#0052FF]/20 selection:text-[#0052FF] dark:selection:bg-[#0052FF]/30 dark:selection:text-blue-200 transition-colors duration-200">
        {/* Offline & Weak Connection Real-Time Status Notice */}
        <OfflineConnectionNotice
          language={language}
          onOpenMyOrders={() => setIsOrdersOpen(true)}
        />

        <Navbar
          onOpenProfile={() => setIsProfileOpen(true)}
          onOpenMyOrders={() => setIsOrdersOpen(true)}
        />

          <main className={`flex-1 w-full max-w-full overflow-x-clip ${!isHiddenRoute ? 'pb-16 md:pb-0' : ''}`}>
            {/* overflow-x-hidden safe boundary */}
            <Outlet />
          </main>

          <Footer />

          {/* Global Mobile Bottom Navigation Bar (Hidden on checkout, courier, and admin/merchant routes) */}
          {!isHiddenRoute && (
            <MobileBottomNav
              onOpenProfile={() => setIsProfileOpen(true)}
              onOpenOrders={() => setIsOrdersOpen(true)}
              isProfileOpen={isProfileOpen}
            />
          )}

          {/* Global User Profile Modal (Lazy-loaded on open) */}
          {isProfileOpen && (
            <Suspense fallback={null}>
              <UserProfileView
                isOpen={isProfileOpen}
                onClose={() => setIsProfileOpen(false)}
                language={language}
                isLoggedIn={isCustomerLoggedIn}
                onLogin={(phone, name) => {
                  loginCustomer(phone, name);
                  setIsProfileOpen(false);
                }}
                onLoginWithSocial={async (provider) => {
                  await loginWithSocial(provider);
                  setIsProfileOpen(false);
                }}
                onLogout={logoutCustomer}
                customerName={customerName}
                setCustomerName={setCustomerName}
                customerPhone={customerPhone}
                setCustomerPhone={setPhone => setCustomerPhone(setPhone)}
                customerEmail={customerEmail}
                setCustomerEmail={setEmail => setCustomerEmail(setEmail)}
                addresses={addresses}
                onAddAddress={addAddress}
                onDeleteAddress={deleteAddress}
                onSetDefaultAddress={setDefaultAddress}
                paymentMethods={paymentMethods}
                onAddPaymentMethod={addPaymentMethod}
                onDeletePaymentMethod={deletePaymentMethod}
                onSetDefaultPaymentMethod={setDefaultPaymentMethod}
                kasmaPoints={kasmaPoints}
                onAddPoints={addPoints}
                pointsLogs={pointsLogs}
                onRedeemReward={redeemReward}
                onOpenMyOrders={() => {
                  setIsProfileOpen(false);
                  setIsOrdersOpen(true);
                }}
                orders={orders}
                showToast={showToast}
              />
            </Suspense>
          )}

          {/* Global Customer Orders & Warranty Certificate Modal (Lazy-loaded on open) */}
          {isOrdersOpen && (
            <Suspense fallback={null}>
              <MyOrdersView
                isOpen={isOrdersOpen}
                onClose={() => setIsOrdersOpen(false)}
                orders={orders}
                offlineOrders={offlineOrders}
                language={language}
                customerPhone={customerPhone}
                showToast={showToast}
              />
            </Suspense>
          )}

          {/* Mobile & Tablet Progressive Web App (PWA) Install Banner */}
          {!isTMA && <PwaInstallPrompt language={language} />}

          {/* Floating WhatsApp and Telegram Customer Support Hub */}
          {!isHiddenRoute && <FloatingSupportHub />}

          {/* Developer Real-Time Mobile Responsiveness Inspector (Dev Only) */}
          {import.meta.env.DEV && <ResponsiveDeviceTester />}
      </div>
      );
};
