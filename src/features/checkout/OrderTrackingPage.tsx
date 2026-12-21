import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useShop } from '../../context/ShopContext';
import { DeliveryTimeEstimator } from '../../components/DeliveryTimeEstimator';
import { Order } from '../../types';
import { 
  Truck, 
  Search, 
  CheckCircle2, 
  Clock, 
  MapPin, 
  Phone, 
  Package, 
  ShieldCheck, 
  AlertCircle,
  Copy,
  ExternalLink,
  ChevronRight,
  RefreshCw,
  ShoppingBag,
  Download,
  Star,
  FileBadge,
  Wrench,
  Check,
  Lock,
  Unlock,
  KeyRound,
  XCircle,
  AlertTriangle
} from 'lucide-react';
import { DigitalWarrantyPass, WarrantyClaim } from '../../types';
import { generateCustomerReceiptPDF } from '../../lib/pdfGenerator';
import { PostDeliveryReviewModal } from '../../components/orders/PostDeliveryReviewModal';
import { DigitalWarrantyPassModal } from '../../components/warranty/DigitalWarrantyPassModal';
import { WarrantyClaimModal } from '../../components/warranty/WarrantyClaimModal';
import { createDigitalWarrantyPass } from '../../lib/warrantyService';
import { getOrderHandoverPin } from '../courier/courierTypes';

export const OrderTrackingPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { orders, language, getOrderWarranties, submitWarrantyClaim, cancelOrder } = useShop();

  const [orderIdInput, setOrderIdInput] = useState(id || '');
  const [phoneInput, setPhoneInput] = useState('');
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Ordered wrong model/variant');
  const [isCancelling, setIsCancelling] = useState(false);
  const [selectedWarranty, setSelectedWarranty] = useState<DigitalWarrantyPass | null>(null);
  const [isWarrantyPassModalOpen, setIsWarrantyPassModalOpen] = useState(false);
  const [isWarrantyClaimModalOpen, setIsWarrantyClaimModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);

  const trackingPin = activeOrder ? getOrderHandoverPin(activeOrder) : '4819';
  const copyTrackingPin = () => {
    navigator.clipboard?.writeText(trackingPin);
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 2000);
  };

  const canCancel = !!activeOrder && (activeOrder.status === 'PENDING_PAYMENT' || activeOrder.status === 'PROCESSING');

  const handleCancelOrder = async () => {
    if (!activeOrder) return;
    setIsCancelling(true);
    try {
      const success = await cancelOrder(activeOrder.id, cancelReason);
      if (success) {
        setIsCancelModalOpen(false);
        setActiveOrder(prev => prev ? {
          ...prev,
          status: 'CANCELLED',
          cancelledAt: new Date().toISOString(),
          escrowStatus: 'REFUNDED_TO_BUYER'
        } : null);
      }
    } finally {
      setIsCancelling(false);
    }
  };

  // Perform search by Order ID and/or Phone
  const performLookup = useCallback(async (searchOrderId?: string, searchPhone?: string) => {
    const qOrderId = (searchOrderId !== undefined ? searchOrderId : orderIdInput).trim();
    const qPhone = (searchPhone !== undefined ? searchPhone : phoneInput).trim();

    if (!qOrderId && !qPhone) {
      if (orders && orders.length > 0) {
        setActiveOrder(orders[0]);
        setOrderIdInput(orders[0].id);
        setPhoneInput(orders[0].customerPhone);
      }
      return;
    }

    setIsLoading(true);
    setErrorMessage('');

    try {
      const params = new URLSearchParams();
      if (qOrderId) params.append('orderId', qOrderId);
      if (qPhone) params.append('phone', qPhone);

      const res = await fetch(`/api/orders/track?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.order) {
          setActiveOrder(data.order);
          setOrderIdInput(data.order.id);
          setPhoneInput(data.order.customerPhone);
          return;
        }
      }

      // Fallback to local in-memory state lookup
      const cleanOrderId = qOrderId.toLowerCase();
      const cleanPhone = qPhone.replace(/[\s\-\+\(\)]/g, '');

      const found = orders.find(o => {
        const oId = (o.id || '').toLowerCase();
        const oPayId = (o.paymentId || '').toLowerCase();
        const oPhone = (o.customerPhone || '').replace(/[\s\-\+\(\)]/g, '');

        if (cleanOrderId && cleanPhone) {
          return (oId.includes(cleanOrderId) || oPayId.includes(cleanOrderId)) &&
                 (oPhone.endsWith(cleanPhone) || cleanPhone.endsWith(oPhone));
        }
        if (cleanOrderId) {
          return oId.includes(cleanOrderId) || oPayId.includes(cleanOrderId);
        }
        if (cleanPhone) {
          return oPhone.endsWith(cleanPhone) || cleanPhone.endsWith(oPhone);
        }
        return false;
      });

      if (found) {
        setActiveOrder(found);
      } else {
        setActiveOrder(null);
        setErrorMessage(
          language === 'en'
            ? 'No order found matching the provided Order ID and Phone number. Please check your confirmation SMS or Telegram message.'
            : 'በተሰጠው የትዕዛዝ መለያ እና ስልክ ቁጥር የተገኘ ትዕዛዝ የለም። እባክዎ የኤስኤምኤስ ወይም የቴሌግራም ማረጋገጫዎን ይመልከቱ።'
        );
      }
    } catch (err: any) {
      console.warn('Network lookup failed, falling back to local state:', err);
      const cleanOrderId = qOrderId.toLowerCase();
      const found = orders.find(o => o.id.toLowerCase().includes(cleanOrderId));
      if (found) {
        setActiveOrder(found);
      } else {
        setActiveOrder(null);
        setErrorMessage(language === 'en' ? 'Unable to reach tracking server.' : 'ከመከታተያ ሰርቨር ጋር መገናኘት አልተቻለም።');
      }
    } finally {
      setIsLoading(false);
    }
  }, [orderIdInput, phoneInput, orders, language]);

  // Initial lookup on mount or route param change
  useEffect(() => {
    if (id) {
      setOrderIdInput(id);
      performLookup(id, '');
    } else if (orders.length > 0 && !activeOrder) {
      setActiveOrder(orders[0]);
      setOrderIdInput(orders[0].id);
      setPhoneInput(orders[0].customerPhone);
    }
  }, [id, orders]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (orderIdInput.trim()) {
      navigate(`/tracking/${encodeURIComponent(orderIdInput.trim())}`, { replace: true });
    }
    performLookup(orderIdInput, phoneInput);
  };

  const copyOrderId = () => {
    if (!activeOrder) return;
    navigator.clipboard.writeText(activeOrder.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const getStepStatus = (stepIndex: number, currentStatus?: string) => {
    if (!currentStatus) return stepIndex === 0 ? 'completed' : 'pending';
    switch (currentStatus) {
      case 'DELIVERED':
        return 'completed';
      case 'SHIPPED':
        return stepIndex <= 2 ? 'completed' : 'pending';
      case 'PROCESSING':
        return stepIndex <= 1 ? 'completed' : 'pending';
      case 'PAID':
        return stepIndex <= 0 ? 'completed' : 'pending';
      case 'PENDING_PAYMENT':
      default:
        return stepIndex === 0 ? 'active' : 'pending';
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Title & Description */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-[#0052FF] text-xs font-bold mb-1">
          <Truck className="w-3.5 h-3.5" />
          <span>{language === 'en' ? 'Addis Ababa Express Logistics' : 'አዲስ አበባ ፈጣን ማድረስ'}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-slate-100 tracking-tight">
          {language === 'en' ? 'Public Order & Courier Tracking' : 'የህዝብ ትዕዛዝ እና መልዕክተኛ መከታተያ'}
        </h1>
        <p className="text-xs text-gray-500 dark:text-slate-400 max-w-lg mx-auto">
          {language === 'en'
            ? 'Track real-time delivery status using your Ethiopian phone number and Order ID.'
            : 'የትዕዛዝዎን ሁኔታ በስልክ ቁጥርዎ እና በትዕዛዝ መለያ ቁጥርዎ በቀጥታ ይከታተሉ።'}
        </p>
      </div>

      {/* Dual Search Input Bar: Order ID + Phone */}
      <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto bg-white dark:bg-[#10192D] p-3 sm:p-4 rounded-3xl border border-gray-200 dark:border-slate-800/90 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Order ID Input */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder={language === 'en' ? 'Order ID (e.g. ord-1718...)' : 'የትዕዛዝ መለያ (ለምሳሌ ord-...)'}
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              className="w-full pl-10 pr-3 py-2.5 rounded-2xl bg-gray-50 dark:bg-[#0B1222] border border-gray-200 dark:border-slate-800/90 text-xs font-semibold text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
            />
          </div>

          {/* Phone Number Input */}
          <div className="relative">
            <Phone className="w-4 h-4 absolute left-3.5 top-3 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder={language === 'en' ? 'Phone (e.g. 0911223344)' : 'ስልክ ቁጥር (ለምሳሌ 0911...)'}
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              className="w-full pl-10 pr-3 py-2.5 rounded-2xl bg-gray-50 dark:bg-[#0B1222] border border-gray-200 dark:border-slate-800/90 text-xs font-semibold text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-2.5 bg-[#0052FF] hover:bg-blue-600 text-white rounded-2xl text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
          <span>{language === 'en' ? 'Track Order Details' : 'ትዕዛዝ ፈልግ'}</span>
        </button>
      </form>

      {/* Error / Not Found Banner */}
      {errorMessage && (
        <div className="max-w-2xl mx-auto p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-start gap-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
          <div>
            <p className="font-bold">{language === 'en' ? 'Order Not Found' : 'ትዕዛዝ አልተገኘም'}</p>
            <p className="mt-0.5 opacity-90">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Tracking Card Display */}
      {activeOrder && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 space-y-8 shadow-sm">
          {/* Header Summary */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-200 dark:border-slate-800/90 gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-base font-black text-gray-900 dark:text-slate-100 font-mono">
                  #{activeOrder.id}
                </span>
                <button
                  type="button"
                  onClick={copyOrderId}
                  className="p-1 rounded-md text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 text-[10px] flex items-center gap-1 cursor-pointer"
                  title="Copy Order ID"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedId ? (language === 'en' ? 'Copied' : 'ተቀድቷል') : ''}</span>
                </button>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  activeOrder.status === 'DELIVERED'
                    ? 'bg-slate-100 dark:bg-[#16223A] text-slate-700 dark:text-slate-200'
                    : activeOrder.status === 'SHIPPED'
                    ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300'
                    : activeOrder.status === 'PROCESSING'
                    ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300'
                    : activeOrder.status === 'CANCELLED'
                    ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60'
                    : 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300'
                }`}>
                  {activeOrder.status}
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                {language === 'en' ? 'Placed on' : 'የታዘዘበት ቀን'} {new Date(activeOrder.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} • {activeOrder.paymentMethod}
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-1.5">
              <span className="text-xs text-gray-400 block">{language === 'en' ? 'Total Settlement' : 'ጠቅላላ ክፍያ'}</span>
              <span className="text-xl font-black text-[#0052FF]">{activeOrder.total.toLocaleString()} ETB</span>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => generateCustomerReceiptPDF(activeOrder, { language })}
                  className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-slate-700/80 bg-white dark:bg-[#16223A] hover:bg-gray-50 dark:hover:bg-zinc-750 text-gray-800 dark:text-slate-200 font-bold text-[11px] flex items-center gap-1.5 transition-all shadow-xs cursor-pointer group"
                  title="Download Tax Receipt & Warranty PDF"
                >
                  <Download className="w-3.5 h-3.5 text-[#0052FF] group-hover:-translate-y-0.5 transition-transform" />
                  <span>{language === 'en' ? 'Receipt (PDF)' : 'ደረሰኝ (PDF)'}</span>
                </button>

                {canCancel && (
                  <button
                    type="button"
                    onClick={() => setIsCancelModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-300 font-bold text-[11px] flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                    title={language === 'en' ? 'Cancel this order' : 'ትዕዛዝ ሰርዝ'}
                  >
                    <XCircle className="w-3.5 h-3.5 text-rose-500" />
                    <span>{language === 'en' ? 'Cancel Order' : 'ትዕዛዝ ሰርዝ'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Cancelled Order Notice Banner */}
          {activeOrder.status === 'CANCELLED' && (
            <div className="p-4 sm:p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200 flex items-start gap-3">
              <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider">
                  {language === 'en' ? 'Order Cancelled' : 'ትዕዛዙ ተሰርዟል'}
                </h4>
                <p className="text-xs text-rose-700/90 dark:text-rose-300/90 leading-relaxed">
                  {language === 'en'
                    ? `This order was cancelled on ${activeOrder.cancelledAt ? new Date(activeOrder.cancelledAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'recently'}. Reserved tech inventory has been returned to stock, and any held escrow funds are marked for refund.`
                    : `ይህ ትዕዛዝ ተሰርዟል። የተያዙት እቃዎች ወደ መደብሩ የተመለሱ ሲሆን በእግድ የተያዘው ክፍያ ተመላሽ እንዲሆን ተመዝግቧል።`}
                </p>
              </div>
            </div>
          )}

          {/* 4-Digit Handover PIN & Escrow Protection Alert */}
          {(() => {
            const isEscrowReleased = activeOrder.escrowStatus === 'RELEASED_TO_MERCHANT' || activeOrder.status === 'DELIVERED';
            return (
              <div className={`p-5 sm:p-6 rounded-3xl border transition-all ${
                isEscrowReleased
                  ? 'bg-[#091A14] border-blue-500/30 text-white'
                  : 'bg-[#0F172A] border-amber-500/30 text-white shadow-md'
              }`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border shadow-sm ${
                      isEscrowReleased
                        ? 'bg-[#0052FF] dark:bg-[#F5A623]/15 text-blue-400 border-blue-500/30'
                        : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    }`}>
                      {isEscrowReleased ? <Unlock className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs sm:text-sm font-bold uppercase tracking-wider ${
                          isEscrowReleased ? 'text-blue-300' : 'text-amber-300'
                        }`}>
                          {isEscrowReleased
                            ? (language === 'en' ? '✓ Handover Complete & Escrow Released' : '✓ እቃው ተረክቧል & ክፍያ ተለቋል')
                            : (language === 'en' ? '🔐 4-Digit Handover PIN & Escrow Protection' : '🔐 ባለ 4-አሃዝ የእቃ ማስረከቢያ ፒን')}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          isEscrowReleased
                            ? 'bg-[#0052FF] dark:bg-[#F5A623]/20 text-blue-300 border-blue-500/30'
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                        }`}>
                          {isEscrowReleased
                            ? (language === 'en' ? 'Escrow Released to Merchant' : 'ክፍያ ለነጋዴው ተለቋል')
                            : (language === 'en' ? 'Escrow Protected in Addis Ababa' : 'በእምነት ሂሳብ የተጠበቀ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
                        {isEscrowReleased
                          ? (language === 'en'
                              ? `Physical device inspection confirmed. Handover PIN was verified, and funds of ${activeOrder.total.toLocaleString()} ETB were securely released to merchant.`
                              : `የእቃ ፍተሻ ተረጋግጧል። ባለ 4-አሃዝ ፒኑ ተረጋግጦ ${activeOrder.total.toLocaleString()} ብር ለነጋዴው ተላልፏል።`)
                          : (language === 'en'
                              ? 'Your payment is locked safely in CBE/Telebirr escrow. Only provide this 4-digit PIN to the courier AFTER you inspect the physical box seal, verify serial number, and test power-on upon arrival.'
                              : 'ክፍያዎ በባንክ ወይም በቴሌብር እግድ (Escrow) ደህንነቱ ተጠብቆ ይቆያል። እቃው አዲስ አበባ አድራሻዎ ሲደርስ ማሸጊያውን፣ መለያ ቁጥሩንና መስራቱን በአካል ፈትሸው ካረጋገጡ በኋላ ብቻ ይህንን 4-አሃዝ ቁጥር ለመልዕክተኛው ይስጡ።')}
                      </p>
                    </div>
                  </div>

                  {/* Digit Display & Copy action */}
                  <div className="flex items-center gap-3 self-stretch md:self-auto justify-between md:justify-end">
                    <div className="flex items-center gap-2">
                      {trackingPin.split('').map((digit, i) => (
                        <span
                          key={i}
                          className={`w-11 h-13 sm:w-12 sm:h-14 rounded-2xl flex items-center justify-center text-xl sm:text-2xl font-black font-mono shadow-inner border ${
                            isEscrowReleased
                              ? 'bg-[#0B2319] border-blue-500/40 text-blue-300'
                              : 'bg-[#141C2E] border-amber-400/40 text-amber-300'
                          }`}
                        >
                          {digit}
                        </span>
                      ))}
                    </div>

                    {!isEscrowReleased && (
                      <button
                        type="button"
                        onClick={copyTrackingPin}
                        className="px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-all shadow-sm cursor-pointer shrink-0"
                        title="Copy PIN"
                      >
                        {copiedPin ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span className="hidden sm:inline">
                          {copiedPin ? (language === 'en' ? 'Copied' : 'ተቀድቷል') : (language === 'en' ? 'Copy PIN' : 'ፒን ቅዳ')}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Stepper Timeline */}
          <div className="space-y-6">
            <h2 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-slate-100">
              {language === 'en' ? 'Delivery Lifecycle Status' : 'የትዕዛዝ ጉዞ ደረጃዎች'}
            </h2>

            <div className="relative pl-7 sm:pl-9 border-l-2 border-gray-200 dark:border-slate-800/90 space-y-8">
              {/* Step 1: Placed & Escrow Held */}
              <div className="relative">
                <div className="absolute -left-[32px] sm:-left-[40px] top-0 w-6 h-6 rounded-full bg-[#0052FF] dark:bg-[#F5A623] text-white flex items-center justify-center text-xs font-bold ring-4 ring-white dark:ring-zinc-900">
                  ✓
                </div>
                <div>
                  <h3 className="text-xs font-bold text-gray-900 dark:text-slate-100">
                    {language === 'en' ? 'Order Placed & Escrow Secured' : 'ትዕዛዝ ተረጋግጧል & ክፍያ ተይዟል'}
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
                    {language === 'en' 
                      ? `Protected checkout completed via ${activeOrder.paymentMethod}. Ref: ${activeOrder.paymentId || activeOrder.id}.`
                      : `በ${activeOrder.paymentMethod} የተረጋገጠ ክፍያ። መለያ: ${activeOrder.paymentId || activeOrder.id}`}
                  </p>
                </div>
              </div>

              {/* Step 2: Quality Inspection & Packing */}
              <div className="relative">
                <div className={`absolute -left-[32px] sm:-left-[40px] top-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ring-4 ring-white dark:ring-zinc-900 ${
                  getStepStatus(1, activeOrder.status) === 'completed'
                    ? 'bg-[#0052FF] dark:bg-[#F5A623] text-white'
                    : 'bg-gray-200 dark:bg-[#16223A] text-gray-500'
                }`}>
                  {getStepStatus(1, activeOrder.status) === 'completed' ? '✓' : '2'}
                </div>
                <div>
                  <h3 className="text-xs font-bold text-gray-900 dark:text-slate-100">
                    {language === 'en' ? 'Merchant Quality Check & Packing' : 'የእቃ ጥራት ምርመራ እና ማሸግ'}
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
                    {activeOrder.packedAt
                      ? (language === 'en' ? `Packed on ${new Date(activeOrder.packedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} with tamper-evident seal.` : `በፋብሪካ ማሸጊያ ታሽጓል።`)
                      : (language === 'en' ? 'Hardware serial logging & tamper-evident packaging by merchant.' : 'የምርት መለያ ተመዝግቦ በመታሸግ ላይ።')}
                  </p>
                </div>
              </div>

              {/* Step 3: Out for Delivery with Courier */}
              <div className="relative">
                <div className={`absolute -left-[32px] sm:-left-[40px] top-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ring-4 ring-white dark:ring-zinc-900 ${
                  getStepStatus(2, activeOrder.status) === 'completed'
                    ? 'bg-[#0052FF] dark:bg-[#F5A623] text-white'
                    : activeOrder.status === 'SHIPPED'
                    ? 'bg-blue-600 text-white animate-pulse'
                    : 'bg-gray-200 dark:bg-[#16223A] text-gray-500'
                }`}>
                  {getStepStatus(2, activeOrder.status) === 'completed' ? '✓' : '3'}
                </div>
                <div>
                  <h3 className="text-xs font-bold text-gray-900 dark:text-slate-100">
                    {language === 'en' ? 'Addis Ababa Courier En Route' : 'መልዕክተኛው በማድረስ ላይ ነው'}
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
                    {activeOrder.courierName ? (
                      <span>
                        {language === 'en' ? 'Courier:' : 'መልዕክተኛ:'} <b>{activeOrder.courierName}</b> 
                        {activeOrder.courierPhone && ` (📞 ${activeOrder.courierPhone})`}
                        {activeOrder.trackingNotes && ` — ${activeOrder.trackingNotes}`}
                      </span>
                    ) : (
                      language === 'en' ? 'Express dispatch to recipient destination.' : 'ፈጣን ማድረስ ወደ ተመረጠው አድራሻ።'
                    )}
                  </p>
                </div>
              </div>

              {/* Step 4: Handover & Settlement */}
              <div className="relative">
                <div className={`absolute -left-[32px] sm:-left-[40px] top-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ring-4 ring-white dark:ring-zinc-900 ${
                  getStepStatus(3, activeOrder.status) === 'completed'
                    ? 'bg-[#0052FF] dark:bg-[#F5A623] text-white'
                    : 'bg-gray-200 dark:bg-[#16223A] text-gray-500'
                }`}>
                  {getStepStatus(3, activeOrder.status) === 'completed' ? '✓' : '4'}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs font-bold text-gray-900 dark:text-slate-100">
                      {language === 'en' ? 'Physical Inspection & Escrow Release' : 'የእቃ ፍተሻ & የእምነት ሂሳብ መልቀቂያ'}
                    </h3>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      (activeOrder.escrowStatus === 'RELEASED_TO_MERCHANT' || activeOrder.status === 'DELIVERED')
                        ? 'bg-slate-100 dark:bg-[#16223A] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/80'
                        : 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                    }`}>
                      {(activeOrder.escrowStatus === 'RELEASED_TO_MERCHANT' || activeOrder.status === 'DELIVERED')
                        ? (language === 'en' ? '✓ Escrow Released to Merchant' : '✓ ክፍያ ለነጋዴው ተለቋል')
                        : (language === 'en' ? '🔒 Held in Escrow (PIN Protected)' : '🔒 ክፍያ በእግድ ተይዟል (በፒን የተጠበቀ)')}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400">
                    {activeOrder.deliveredAt || activeOrder.escrowStatus === 'RELEASED_TO_MERCHANT'
                      ? (language === 'en' 
                          ? `Device inspection confirmed and 4-digit PIN verified. Warranty and serial protection active!` 
                          : `የመሳሪያው ምርመራ ተረጋግጦ በ4-አሃዝ ፒን እቃው ተረክቧል። ኦፊሴላዊ ዋስትና ነቅቷል!`)
                      : (language === 'en' 
                          ? `Driver inspects seal & power-on test. Provide your 4-digit PIN (${trackingPin}) only upon physical satisfaction to release escrow funds.` 
                          : `መልዕክተኛው ማሸጊያውንና መስራቱን ያረጋግጣል። እቃው ትክክለኛ መሆኑን ሲያረጋግጡ ክፍያውን ለመልቀቅ ባለ 4-አሃዝ ፒንዎን (${trackingPin}) ይስጡ።`)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Courier Contact Card */}
          {activeOrder.courierPhone && (
            <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
                <Truck className="w-5 h-5 text-[#0052FF]" />
                <div>
                  <p className="font-bold text-gray-900 dark:text-slate-100">
                    {activeOrder.courierName || 'Addis Express Courier'}
                  </p>
                  <p className="text-[11px] text-gray-500">{activeOrder.courierPhone}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/courier/${activeOrder.id}`}
                  className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-[#16223A] hover:bg-slate-800 text-slate-200 font-bold transition-all text-xs flex items-center gap-1.5 border border-slate-700"
                  title="Driver Route Portal View"
                >
                  <Truck className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">{language === 'en' ? 'Driver View' : 'የአሽከርካሪ እይታ'}</span>
                </Link>
                <a
                  href={`tel:${activeOrder.courierPhone.replace(/\s+/g, '')}`}
                  className="px-4 py-2 rounded-xl bg-[#0052FF] hover:bg-blue-600 text-white font-bold transition-all shadow-xs flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Call Courier' : 'ለአሽከርካሪው ይደውሉ'}</span>
                </a>
              </div>
            </div>
          )}

          {/* Post-Delivery Customer Review & Rating Banner (Exclusive to DELIVERED status) */}
          {activeOrder.status === 'DELIVERED' && (
            <div className="p-5 rounded-3xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/30 dark:border-amber-500/20 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-amber-500/20">
                    <Star className="w-5 h-5 fill-white" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-slate-100">
                        {language === 'en' ? 'Verified Post-Delivery Review & Rating' : 'የተረጋገጠ የገዢ ደረጃ እና አስተያየት'}
                      </h3>
                      {activeOrder.reviewed && (
                        <span className="text-[10px] bg-slate-100 dark:bg-[#16223A] text-slate-700 dark:text-slate-200 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{language === 'en' ? 'Reviewed' : 'ተገምግሟል'}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-600 dark:text-slate-300 mt-0.5">
                      {activeOrder.reviewed
                        ? (language === 'en' 
                            ? 'Thank you! Your verified review helps other Ethiopian tech shoppers.' 
                            : 'እናመሰግናለን! የእርስዎ ግምገማ ሌሎች ኢትዮጵያውያን ሸማቾችን ይረዳል/ያበረታታል።')
                        : (language === 'en'
                            ? 'Your package has been delivered. Share your rating on product authenticity & courier speed.'
                            : 'እቃዎ ደርሷል። ስለ እቃው ጥራት እና ስለ ማድረሻ ፍጥነቱ ደረጃ ይስጡ።')}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition-all flex items-center gap-2 cursor-pointer self-start sm:self-auto shrink-0"
                >
                  <Star className="w-3.5 h-3.5 fill-white" />
                  <span>
                    {activeOrder.reviewed
                      ? (language === 'en' ? 'View / Update Review' : 'ግምገማ ይመልከቱ/ያሻሽሉ')
                      : (language === 'en' ? 'Rate Delivered Items (⭐)' : 'ደረጃ ይስጡ (⭐)')}
                  </span>
                </button>
              </div>

              {activeOrder.orderReviews && activeOrder.orderReviews.length > 0 && (
                <div className="pt-2 border-t border-amber-500/20 space-y-2">
                  {activeOrder.orderReviews.map((rev, rIdx) => (
                    <div key={rIdx} className="p-3 rounded-2xl bg-white/80 dark:bg-[#10192D]/80 border border-amber-200/50 dark:border-amber-900/30 text-xs flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`}
                            />
                          ))}
                        </div>
                        <span className="font-bold text-gray-800 dark:text-slate-200">
                          {rev.rating}/5
                        </span>
                        <span className="text-gray-500 italic truncate max-w-xs">
                          "{rev.comment.split('\n')[0]}"
                        </span>
                      </div>
                      <span className="text-[10px] text-gray-400">
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Destination Details */}
          <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800/90 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-[#0052FF] shrink-0" />
              <div>
                <p className="font-bold text-gray-900 dark:text-slate-100">{activeOrder.shippingAddress}</p>
                <p className="text-[11px] text-gray-500">
                  {language === 'en' ? 'Recipient:' : 'ተቀባይ:'} {activeOrder.customerName} ({activeOrder.customerPhone})
                </p>
              </div>
            </div>

            {activeOrder.coordinates && (
              <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                <span className="text-[10px] font-mono px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0052FF] dark:text-blue-300 border border-blue-200 dark:border-blue-900/40">
                  {activeOrder.coordinates.lat.toFixed(4)}°N, {activeOrder.coordinates.lng.toFixed(4)}°E
                </span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${activeOrder.coordinates.lat},${activeOrder.coordinates.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-slate-700/80 bg-white dark:bg-[#10192D] text-[11px] font-bold text-[#0052FF] hover:bg-blue-50 flex items-center gap-1 transition-all"
                  title="Open exact courier destination in Google Maps"
                >
                  <span>Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          {/* Items In Order Summary */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-500 flex items-center gap-2">
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{language === 'en' ? 'Items in Package' : 'የተካተቱ እቃዎች'}</span>
            </h3>
            <div className="space-y-2">
              {activeOrder.items.map((item, idx) => {
                const itemWarranties = getOrderWarranties ? getOrderWarranties(activeOrder) : (activeOrder.warranties || []);
                const itemWarranty = itemWarranties.find(w => w.productId === item.product.id && w.sku === item.sku) 
                  || itemWarranties[idx] 
                  || createDigitalWarrantyPass(activeOrder, item);

                return (
                  <div key={idx} className="p-3.5 rounded-2xl bg-gray-50 dark:bg-[#0B1222] border border-gray-100 dark:border-zinc-850 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-gray-900 dark:text-slate-100">{item.product.nameEn}</p>
                        <p className="text-[11px] text-gray-400">
                          {item.variantName || 'Standard'} • Qty: {item.quantity}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-gray-900 dark:text-slate-100">
                        {(item.price * item.quantity).toLocaleString()} ETB
                      </span>
                    </div>

                    {/* Tamper-Evident Warranty Pass Action Bar */}
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800/90 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-gray-500">
                        <span className="font-bold text-gray-400">S/N:</span>
                        <span className="font-bold text-gray-800 dark:text-slate-200 bg-white dark:bg-[#10192D] px-2 py-0.5 rounded-md border border-gray-200 dark:border-slate-800/90">
                          {itemWarranty.serialNumber}
                        </span>
                        {itemWarranty.imei && (
                          <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold hidden sm:inline">
                            • IMEI Ready
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWarranty(itemWarranty);
                            setIsWarrantyPassModalOpen(true);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-[#0052FF] dark:text-blue-300 font-bold text-[11px] transition-all flex items-center gap-1.5 cursor-pointer border border-blue-200 dark:border-blue-900/50"
                        >
                          <FileBadge className="w-3.5 h-3.5" />
                          <span>{language === 'en' ? 'Digital Warranty Pass' : 'የዋስትና ሰነድ'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWarranty(itemWarranty);
                            setIsWarrantyClaimModalOpen(true);
                          }}
                          className="px-2 py-1.5 rounded-xl bg-gray-100 dark:bg-[#142038] hover:bg-gray-200 dark:hover:bg-[#16223A] text-gray-700 dark:text-slate-300 font-bold text-[11px] transition-all flex items-center gap-1 cursor-pointer"
                          title="File Claim"
                        >
                          <Wrench className="w-3 h-3 text-amber-500" />
                          <span>{language === 'en' ? 'Claim' : 'ጥገና'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Warranty Claims Section (if any) */}
            {activeOrder.warrantyClaims && activeOrder.warrantyClaims.length > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 space-y-3 mt-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-amber-900 dark:text-amber-300">
                      {language === 'en' ? 'Active Warranty Claims' : 'የገቢር ዋስትና ጥያቄዎች'}
                    </h4>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-200">
                    {activeOrder.warrantyClaims.length} {language === 'en' ? 'Claim(s)' : 'ጥያቄ'}
                  </span>
                </div>

                <div className="space-y-2">
                  {activeOrder.warrantyClaims.map((claim) => (
                    <div key={claim.id} className="p-3 rounded-xl bg-white/90 dark:bg-[#10192D]/90 border border-amber-200/60 dark:border-amber-900/40 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-gray-900 dark:text-slate-100">{claim.id}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 uppercase">
                          {claim.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-600 dark:text-slate-300">
                        {claim.issueType} • {claim.serviceMethod === 'COURIER_PICKUP' ? '🛵 Free Courier Pickup' : '🏢 Bole Hub Walk-in'}
                      </p>
                      <p className="text-[10px] text-gray-400 italic">
                        "{claim.description}"
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800/90 space-y-1 text-xs">
              <div className="flex justify-between text-gray-500">
                <span>{language === 'en' ? 'Subtotal' : 'የእቃ ዋጋ'}</span>
                <span>{activeOrder.subtotal.toLocaleString()} ETB</span>
              </div>
              <div className="flex justify-between text-gray-500">
                <span>{language === 'en' ? 'Express Delivery Fee' : 'የማድረሻ ክፍያ'}</span>
                <span>{activeOrder.shippingFee.toLocaleString()} ETB</span>
              </div>
              <div className="flex justify-between font-bold text-sm text-gray-950 dark:text-white pt-1">
                <span>{language === 'en' ? 'Total Paid' : 'ጠቅላላ ክፍያ'}</span>
                <span className="text-[#0052FF]">{activeOrder.total.toLocaleString()} ETB</span>
              </div>
            </div>

            <div className="pt-3">
              <button
                type="button"
                onClick={() => generateCustomerReceiptPDF(activeOrder, { language })}
                className="w-full py-3 px-4 rounded-xl border border-gray-200 dark:border-slate-700/80 bg-white dark:bg-[#16223A] hover:bg-gray-50 dark:hover:bg-zinc-750 text-gray-900 dark:text-slate-100 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer group"
              >
                <Download className="w-4 h-4 text-[#0052FF] group-hover:-translate-y-0.5 transition-transform" />
                <span>{language === 'en' ? 'Download Official Tax Receipt & Warranty (PDF)' : 'ህጋዊ የሽያጭ ደረሰኝ እና የዋስትና ሰነድ አውርድ (PDF)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Delivery Customer Review & Rating Modal */}
      {activeOrder && (
        <PostDeliveryReviewModal
          order={activeOrder}
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
          language={language}
        />
      )}

      {/* Digital Warranty Pass Certificate Modal */}
      <DigitalWarrantyPassModal
        warranty={selectedWarranty}
        isOpen={isWarrantyPassModalOpen}
        onClose={() => setIsWarrantyPassModalOpen(false)}
        language={language}
        onRequestClaim={(warrantyPass) => {
          setSelectedWarranty(warrantyPass);
          setIsWarrantyClaimModalOpen(true);
        }}
      />

      {/* Warranty Claim Submission Modal */}
      <WarrantyClaimModal
        warranty={selectedWarranty}
        isOpen={isWarrantyClaimModalOpen}
        onClose={() => setIsWarrantyClaimModalOpen(false)}
        language={language}
        onSubmitClaim={async (claimData) => {
          return await submitWarrantyClaim(claimData);
        }}
      />

      {/* Customer Cancel Order Confirmation Modal */}
      {isCancelModalOpen && activeOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#10192D] border border-gray-200 dark:border-slate-800/90 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900 dark:text-white">
                  {language === 'en' ? `Cancel Order #${activeOrder.id}?` : `ትዕዛዝ #${activeOrder.id} ይሰረዝ?`}
                </h3>
                <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {language === 'en'
                    ? 'Are you sure you want to cancel this order? Reserved items will be released back to the store, and your escrow payment will be marked for refund.'
                    : 'እርግጠኛ ነዎት ይህንን ትዕዛዝ መሰረዝ ይፈልጋሉ? የተያዘው እቃ ወደ መደብሩ ይመለሳል እንዲሁም ክፍያዎ ተመላሽ እንዲሆን ይመዘገባል።'}
                </p>
              </div>
            </div>

            {/* Reason selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700 dark:text-slate-300">
                {language === 'en' ? 'Reason for Cancellation:' : 'የስረዛ ምክንያት፡'}
              </label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700/80 bg-gray-50 dark:bg-[#16223A] text-xs font-bold text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
              >
                <option value="Ordered wrong model/variant">
                  {language === 'en' ? 'Ordered wrong model / variant' : 'የተሳሳተ ሞዴል / ምርት መርጬ ነው'}
                </option>
                <option value="Wrong delivery address / sub-city">
                  {language === 'en' ? 'Wrong delivery address / sub-city' : 'የማድረሻ አድራሻ / ክፍለ ከተማ ተሳስቻለሁ'}
                </option>
                <option value="Found alternative / changed mind">
                  {language === 'en' ? 'Found alternative / changed mind' : 'ሌላ አማራጭ አግኝቻለሁ / ሃሳቤን ቀይሬያለሁ'}
                </option>
                <option value="Duplicate order placed">
                  {language === 'en' ? 'Duplicate order placed' : 'ትዕዛዙ ተደግሟል'}
                </option>
                <option value="Other reason">
                  {language === 'en' ? 'Other reason' : 'ሌላ ምክንያት'}
                </option>
              </select>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                disabled={isCancelling}
                className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700/80 text-xs font-bold text-gray-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-[#16223A] transition-colors cursor-pointer"
              >
                {language === 'en' ? 'Keep Order' : 'ይቅር'}
              </button>
              <button
                type="button"
                onClick={handleCancelOrder}
                disabled={isCancelling}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black transition-all shadow-md shadow-rose-600/20 cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isCancelling ? (
                  <span>{language === 'en' ? 'Cancelling...' : 'በመሰረዝ ላይ...'}</span>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    <span>{language === 'en' ? 'Confirm Cancellation' : 'አረጋግጥና ሰርዝ'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Delivery Time & Fee Estimator (Moved from Home Page) */}
      <div className="mt-8">
        <DeliveryTimeEstimator language={language} variant="banner" />
      </div>
    </div>
  );
};
