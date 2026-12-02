import React, { useState } from 'react';
import { AlertTriangle, CheckCircle, Plus, Tag, Trash2 } from 'lucide-react';
import { PromoCode } from '../../types';

interface AdminPromotionsTabProps {
  promoCodes: PromoCode[];
  onAddPromoCode: (promo: PromoCode) => void;
  onRemovePromoCode: (code: string) => void;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}

export const AdminPromotionsTab: React.FC<AdminPromotionsTabProps> = ({
  promoCodes,
  onAddPromoCode,
  onRemovePromoCode,
  showToast,
}) => {
  const [newCode, setNewCode] = useState('');
  const [newType, setNewType] = useState<'PERCENTAGE' | 'FLAT' | 'FREE_SHIPPING'>('PERCENTAGE');
  const [newValue, setNewValue] = useState<number>(10);
  const [newMinSubtotal, setNewMinSubtotal] = useState<string>('');
  const [newDescEn, setNewDescEn] = useState('');
  const [newDescAm, setNewDescAm] = useState('');
  const [promoError, setPromoError] = useState('');
  const [promoSuccess, setPromoSuccess] = useState('');

  const handleCreatePromo = (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError('');
    setPromoSuccess('');

    const formattedCode = newCode.trim().toUpperCase();
    if (!formattedCode) {
      setPromoError('Promo code name is required.');
      return;
    }

    if (promoCodes.some((p) => p.code === formattedCode)) {
      setPromoError(`A promo code with "${formattedCode}" already exists.`);
      return;
    }

    if (newValue <= 0) {
      setPromoError('Discount value must be greater than 0.');
      return;
    }

    if (!newDescEn.trim() || !newDescAm.trim()) {
      setPromoError('Please provide descriptions in both English and Amharic.');
      return;
    }

    const minSub = newMinSubtotal.trim() ? parseInt(newMinSubtotal) : undefined;

    const promo: PromoCode = {
      code: formattedCode,
      type: newType,
      value: newValue,
      minSubtotal: minSub,
      descriptionEn: newDescEn.trim(),
      descriptionAm: newDescAm.trim(),
    };

    onAddPromoCode(promo);
    setPromoSuccess(`Promo code "${formattedCode}" created successfully!`);
    showToast(`Promo code "${formattedCode}" published successfully.`, 'success');

    setNewCode('');
    setNewType('PERCENTAGE');
    setNewValue(10);
    setNewMinSubtotal('');
    setNewDescEn('');
    setNewDescAm('');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">Platform Promotions &amp; Loyalty Campaign Manager</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Deploy, activate, and review dynamic loyalty promo codes, set minimum subtotal requirements, and track overall savings.</p>
        </div>
        <span className="text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800 px-3 py-1 rounded-full">
          {promoCodes.length} Active Promos
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 space-y-4 shadow-xs">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800/90 pb-2.5">
            <Plus className="w-4 h-4 text-[#0052FF]" /> Create Promo Code
          </h4>

          {promoError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl flex items-center gap-1.5 font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{promoError}</span>
            </div>
          )}

          {promoSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-600 text-xs rounded-xl flex items-center gap-1.5 font-bold">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{promoSuccess}</span>
            </div>
          )}

          <form onSubmit={handleCreatePromo} className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Promo Code String</label>
              <input
                type="text"
                required
                placeholder="e.g. KASMA30"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="w-full border border-slate-200 dark:border-slate-700/80 bg-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black font-bold uppercase text-zinc-900"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Discount Mechanics</label>
              <select
                value={newType}
                onChange={(e) => {
                  setNewType(e.target.value as any);
                  setNewValue(e.target.value === 'PERCENTAGE' ? 10 : e.target.value === 'FLAT' ? 100 : 150);
                }}
                className="w-full border border-slate-200 dark:border-slate-700/80 bg-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black font-bold text-zinc-900"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FLAT">Flat Rate Discount (ETB)</option>
                <option value="FREE_SHIPPING">Free Shipping Discount</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                {newType === 'PERCENTAGE' ? 'Discount Percentage (%)' : newType === 'FLAT' ? 'Discount Value (ETB)' : 'Shipping Subsidy (ETB)'}
              </label>
              <input
                type="number"
                required
                disabled={newType === 'FREE_SHIPPING'}
                min={1}
                max={newType === 'PERCENTAGE' ? 100 : 50000}
                value={newValue}
                onChange={(e) => setNewValue(Math.max(1, parseInt(e.target.value) || 0))}
                className="w-full border border-slate-200 dark:border-slate-700/80 bg-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black font-bold font-mono text-zinc-900"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Min Subtotal Threshold (ETB - Optional)</label>
              <input
                type="number"
                placeholder="e.g. 1000 (leave blank for none)"
                value={newMinSubtotal}
                onChange={(e) => setNewMinSubtotal(e.target.value)}
                className="w-full border border-slate-200 dark:border-slate-700/80 bg-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black font-bold font-mono text-zinc-900"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">English description text</label>
              <input
                type="text"
                required
                placeholder="e.g. 10% OFF on traditional dresses"
                value={newDescEn}
                onChange={(e) => setNewDescEn(e.target.value)}
                className="w-full border border-slate-200 dark:border-slate-700/80 bg-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black text-zinc-900"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Amharic translation copy</label>
              <input
                type="text"
                required
                placeholder="e.g. 10% የሀበሻ ባህላዊ ልብሶች ቅናሽ"
                value={newDescAm}
                onChange={(e) => setNewDescAm(e.target.value)}
                className="w-full border border-slate-200 dark:border-slate-700/80 bg-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black text-zinc-900"
              />
            </div>

            <button
              type="submit"
              className="w-full h-10 bg-[#0052FF] hover:bg-blue-600 text-white font-semibold rounded-xl text-xs transition-colors shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Deploy Promo Code
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 space-y-4 shadow-xs">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/90 pb-2">
            Active Coupon Registry
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {promoCodes.map((promo) => (
              <div key={promo.code} className="border border-slate-200 dark:border-slate-800/90 p-4 rounded-2xl bg-zinc-50/20 flex flex-col justify-between hover:border-indigo-400 transition-all relative shadow-xs group">
                <div>
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="bg-black text-white font-mono text-xs font-black px-2.5 py-1 rounded-md tracking-wider">
                        {promo.code}
                      </span>
                      <span className="ml-2 text-[10px] font-black uppercase text-indigo-600">
                        {promo.type === 'PERCENTAGE' ? `${promo.value}% OFF` : promo.type === 'FLAT' ? `${promo.value.toLocaleString()} ETB OFF` : 'Free Shipping'}
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        onRemovePromoCode(promo.code);
                        showToast(`Promo code "${promo.code}" deactivated.`, 'error');
                      }}
                      className="text-gray-300 hover:text-rose-600 p-1 rounded-lg transition-colors cursor-pointer"
                      title="Deactivate Promo"
                    >
                      <Trash2 className="w-4.5 h-4.5" />
                    </button>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs">
                    <p className="font-semibold text-zinc-800">{promo.descriptionEn}</p>
                    <p className="text-[11px] text-gray-500 font-medium">{promo.descriptionAm}</p>

                    {promo.minSubtotal && (
                      <p className="text-[11px] font-bold text-amber-600 bg-amber-50 inline-block px-2 py-0.5 rounded border border-amber-200 uppercase tracking-wider mt-1 font-mono">
                        Min Subtotal: {promo.minSubtotal.toLocaleString()} ETB
                      </p>
                    )}
                  </div>
                </div>

                <div className="border-t border-slate-200/80 dark:border-slate-800/90 pt-2.5 mt-4 flex justify-between items-center text-[11px] text-gray-400 font-bold uppercase tracking-wider">
                  <span>Ledger parity</span>
                  <span className="text-emerald-500 font-bold">● ACTIVE ON STOREFRONT</span>
                </div>
              </div>
            ))}

            {promoCodes.length === 0 && (
              <div className="md:col-span-2 py-16 text-center border border-dashed border-slate-200 dark:border-slate-800/90 rounded-2xl bg-gray-50/10">
                <Tag className="w-8 h-8 text-zinc-300 mx-auto mb-3" />
                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">No Active Promo Codes</p>
                <p className="text-[10px] text-gray-400 mt-0.5">Deploy new campaign coupons using the creator form on the left.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
