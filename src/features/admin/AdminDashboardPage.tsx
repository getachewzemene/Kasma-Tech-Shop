import React, { useState } from 'react';
import { useShop } from '../../context/ShopContext';
import AdminDashboard from '../../components/AdminDashboard';
import { Lock, CheckCircle, AlertCircle, ShieldCheck, Eye, EyeOff } from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const { 
    products, 
    merchants, 
    orders, 
    auditLogs, 
    language, 
    approveProduct, 
    rejectProduct, 
    approveMerchantKyc, 
    toggleMerchantStatus, 
    approvePayout,
    updateOrderStatus,
    promoCodes,
    addPromoCode,
    deletePromoCode,
    showToast
  } = useShop();

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('kasma_admin_auth') === 'true' && !!localStorage.getItem('kasma_admin_token');
  });
  const [adminActor, setAdminActor] = useState<string>(() => {
    return localStorage.getItem('kasma_admin_actor') || 'Kasma Administrator';
  });
  const [username, setUsername] = useState(import.meta.env.DEV ? 'kasma-admin' : '');
  const [password, setPassword] = useState(import.meta.env.DEV ? 'kasma_admin123' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Invalid administrator credentials.');
      }
      const resolvedActor = data.user?.name || data.user?.email || username.trim() || 'Kasma Administrator';
      localStorage.setItem('kasma_admin_token', data.token);
      localStorage.setItem('kasma_auth_token', data.token);
      localStorage.setItem('kasma_admin_auth', 'true');
      localStorage.setItem('kasma_admin_actor', resolvedActor);
      setAdminActor(resolvedActor);
      setIsAdminAuthenticated(true);
      showToast('Administrator session authenticated with JWT clearance', 'success');
    } catch (err: any) {
      setAuthError(err.message || 'Invalid administrator credentials.');
    }
  };

  const handleAdminLogout = () => {
    setIsAdminAuthenticated(false);
    localStorage.removeItem('kasma_admin_auth');
    localStorage.removeItem('kasma_admin_token');
    localStorage.removeItem('kasma_admin_actor');
    showToast('Administrator logged out', 'info');
  };

  if (!isAdminAuthenticated) {
    return (
      <div className="min-h-[calc(100vh-8rem)] w-full flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-md bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 rounded-2xl shadow-lg p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2.5">
            <div className="w-12 h-12 bg-[#0052FF]/10 text-[#0052FF] dark:bg-blue-950/60 dark:text-blue-400 rounded-2xl flex items-center justify-center mx-auto border border-[#0052FF]/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {language === 'en' ? 'Administrator Sign In' : 'የአስተዳዳሪ መግቢያ'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {language === 'en'
                ? 'Sign in to manage orders, payment verification, merchant KYC, and courier dispatch.'
                : 'ትዕዛዞችን፣ ክፍያዎችን፣ ነጋዴዎችን እና መልዕክተኞችን ለማስተዳደር ይግቡ።'}
            </p>
          </div>

          {/* Demo Credentials Quick Fill Banner */}
          {import.meta.env.DEV && (
            <div className="bg-slate-50 dark:bg-[#16223A]/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="font-semibold text-[#0052FF] dark:text-blue-400 text-xs">
                  Dev Quick Fill
                </div>
                <div className="font-mono text-xs text-slate-600 dark:text-slate-300 truncate">
                  kasma-admin / kasma_admin123
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUsername('kasma-admin');
                  setPassword('kasma_admin123');
                  setAuthError('');
                }}
                className="h-9 px-3.5 bg-white dark:bg-[#10192D] hover:bg-slate-100 dark:hover:bg-[#16223A] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700/80 font-semibold rounded-xl shrink-0 cursor-pointer text-xs transition-colors"
              >
                Auto-Fill
              </button>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {language === 'en' ? 'Administrator Username' : 'የአስተዳዳሪ ስም'}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setAuthError('');
                }}
                placeholder="kasma-admin"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-[#0052FF]/25 focus:border-[#0052FF] transition-all"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {language === 'en' ? 'Password' : 'የይለፍ ቃል'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setAuthError('');
                  }}
                  className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1222] text-sm font-mono text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-[#0052FF]/25 focus:border-[#0052FF] transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <div className="flex items-center gap-2 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs px-3.5 py-2.5 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="font-medium">{authError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full h-11 bg-[#0052FF] hover:bg-blue-600 active:scale-[0.99] text-white font-semibold text-sm rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>{language === 'en' ? 'Sign In to Admin Console' : 'ወደ አስተዳዳሪ ገጽ ግባ'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <AdminDashboard
        products={products}
        merchants={merchants}
        orders={orders}
        auditLogs={auditLogs}
        onApproveProduct={approveProduct}
        onRejectProduct={rejectProduct}
        onApproveMerchantKyc={approveMerchantKyc}
        onToggleMerchantStatus={toggleMerchantStatus}
        onApprovePayout={approvePayout}
        language={language}
        promoCodes={promoCodes}
        onAddPromoCode={addPromoCode}
        onRemovePromoCode={deletePromoCode}
        onUpdateOrderStatus={updateOrderStatus}
        adminActor={adminActor}
        onLogout={handleAdminLogout}
      />
    </div>
  );
};
