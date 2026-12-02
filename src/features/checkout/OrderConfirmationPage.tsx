import React, { useState, useEffect } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { useShop } from '../../context/ShopContext';
import {
  CheckCircle,
  Truck,
  MapPin,
  Phone,
  Clock,
  ArrowRight,
  ShieldCheck,
  Download,
  Share2,
  Package,
  ExternalLink,
  Copy,
  Check,
  Lock,
  KeyRound,
  Send,
  MessageCircle
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { generateCustomerReceiptPDF } from '../../lib/pdfGenerator';
import { getOrderHandoverPin } from '../courier/courierTypes';
import { getWhatsAppDirectUrl, KASMA_CONTACTS } from '../../constants/contacts';
import { isTelegramWebApp, closeTelegramMiniApp, sendTelegramData } from '../../utils/telegramWebApp';

export const OrderConfirmationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const checkoutUrl = searchParams.get('checkoutUrl');
  const { orders, language, customerEmail, customerPhone } = useShop();

  const [copiedPin, setCopiedPin] = useState(false);

  const order = orders.find(o => o.id === id) || orders[0];
  const handoverPin = order ? getOrderHandoverPin(order) : '8492';

  // Auto-send data back to Telegram Bot if executing inside Telegram Mini App
  useEffect(() => {
    if (order && isTelegramWebApp()) {
      try {
        sendTelegramData({
          action: 'ORDER_PLACED',
          orderId: order.id,
          total: order.total,
          handoverPin: handoverPin,
          paymentMethod: order.paymentMethod,
          status: order.status
        });
      } catch (err) {
        console.warn('Telegram Mini App sendData notification:', err);
      }
    }
  }, [order, handoverPin]);

  const handleCopyPin = () => {
    navigator.clipboard?.writeText(handoverPin);
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 2000);
  };

  const getOrderShareText = () => {
    if (!order) return '';
    const itemsList = order.items
      .map(i => `• ${i.product.nameEn} (${i.variantName || 'Standard'}) x${i.quantity} — ${(i.price * i.quantity).toLocaleString()} ETB`)
      .join('\n');
    const paymentDesc = order.paymentMethod === 'COD'
      ? 'Cash on Delivery (በዕቃ ርክክብ ጊዜ የሚከፈል)'
      : `Bank Transfer / Telebirr ${order.paymentReference ? `(Ref: ${order.paymentReference})` : ''}`;

    return `🛍️ KASMA TECH SHOP — ORDER #${order.id}
👤 Customer: ${order.customerName} (📞 ${order.customerPhone})
📍 Destination: ${order.shippingAddress}
💳 Payment: ${paymentDesc}
🔢 Handover PIN: ${handoverPin}

📦 Items Ordered:
${itemsList}

💰 Total Amount: ${order.total.toLocaleString()} ETB
🚚 Track Live: ${window.location.origin}/tracking/${order.id}`;
  };

  const handleSendTelegram = () => {
    const text = encodeURIComponent(getOrderShareText());
    window.open(`https://t.me/share/url?url=${encodeURIComponent(`${window.location.origin}/tracking/${order?.id || id}`)}&text=${text}`, '_blank');
  };

  const handleSendWhatsApp = () => {
    const text = getOrderShareText();
    window.open(getWhatsAppDirectUrl(text), '_blank');
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Success Badge */}
      <div className="text-center space-y-3">
        <div className="w-16 h-16 rounded-3xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-md">
          <CheckCircle className="w-9 h-9" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-slate-100 tracking-tight">
          {order?.paymentMethod === 'COD'
            ? (language === 'en' ? 'Cash On Delivery Order Confirmed!' : 'የእጅ በእጅ ክፍያ ትዕዛዝ ተረጋግጧል!')
            : (language === 'en' ? 'Order Confirmed & Escrow Secured!' : 'ትዕዛዝዎ ተረጋግጧል!')}
        </h1>
        <p className="text-xs text-gray-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {language === 'en'
            ? 'Your purchase has been routed to the merchant. An Addis Ababa express courier has been assigned for fulfillment.'
            : 'ትዕዛዝዎ ወደ ነጋዴው ተልኳል። ፈጣን የማድረሻ መልዕክተኛ ተመድቦ ወደ እርስዎ ይላካል።'}
        </p>
      </div>

      {/* 4-Digit Handover PIN & Escrow Protection Hero Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#0F172A] border border-amber-500/30 shadow-xl space-y-4 text-white">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0 shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-300">
                  {language === 'en' ? '🔐 4-Digit Delivery Handover PIN' : '🔐 ባለ 4-አሃዝ የእቃ ማስረከቢያ ሚስጥር ቁጥር'}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {language === 'en' ? 'Escrow Protected' : 'በእምነት ዋስትና የተጠበቀ'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
                {language === 'en'
                  ? 'Your payment is locked safely in CBE/Telebirr escrow. Only provide this 4-digit PIN to the courier AFTER you inspect the physical box, check the serial number, and verify power-on condition upon arrival in Addis Ababa.'
                  : 'ክፍያዎ በባንክ ወይም በቴሌብር እግድ (Escrow) ደህንነቱ ተጠብቆ ይቆያል። እቃው አዲስ አበባ አድራሻዎ ሲደርስ ሳጥኑን፣ መለያ ቁጥሩንና መስራቱን በአካል ፈትሸው ካረጋገጡ በኋላ ብቻ ይህንን 4-አሃዝ ቁጥር ለመልዕክተኛው ይስጡ።'}
              </p>
            </div>
          </div>
        </div>

        {/* Big Digit PIN Display & 1-Tap Copy */}
        <div className="p-4 rounded-2xl bg-[#090D16] border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {handoverPin.split('').map((digit, i) => (
              <span
                key={i}
                className="w-12 h-14 rounded-2xl bg-[#141C2E] border border-amber-400/40 flex items-center justify-center text-2xl font-black font-mono text-amber-300 shadow-inner"
              >
                {digit}
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopyPin}
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
          >
            {copiedPin ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copiedPin ? (language === 'en' ? 'Copied PIN!' : 'ተቀድቷል!') : (language === 'en' ? 'Copy Handover PIN' : 'ሚስጥር ቁጥሩን ቅዳ')}</span>
          </button>
        </div>
      </div>

      {/* Chapa Hosted Payment Callout (if digital payment link exists) */}
      {checkoutUrl && (
        <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="space-y-0.5 text-center sm:text-left">
            <span className="font-black text-emerald-900 dark:text-emerald-300 text-xs flex items-center gap-1.5 justify-center sm:justify-start">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>{language === 'en' ? 'Chapa Gateway Session Active' : 'የጫፓ ክፍያ ገጽ ዝግጁ ነው'}</span>
            </span>
            <p className="text-[11px] text-gray-600 dark:text-slate-400">
              {language === 'en'
                ? 'Complete payment via Telebirr, CBE Birr, Awash, or Card on Chapa\'s secure hosted checkout.'
                : 'በቴሌብር፣ በሲቢኢ ብር፣ በአዋሽ ወይም በባንክ ካርድ በጫፓ ደህንነቱ በተጠበቀ ገጽ ይክፈሉ።'}
            </p>
          </div>
          <a
            href={checkoutUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-sm shrink-0 flex items-center gap-2 transition-all cursor-pointer"
          >
            <span>{language === 'en' ? 'Pay with Chapa' : 'በጫፓ ክፈል'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Main Order Voucher Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 space-y-6 shadow-sm">
        {/* Header row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-200 dark:border-slate-800/90 gap-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">Order Reference</span>
            <p className="text-base font-black text-gray-900 dark:text-slate-100 font-mono">
              #{order ? order.id : id}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Courier Verification PIN */}
            <div className="p-2.5 px-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-center">
              <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-wider block">Handover PIN</span>
              <span className="text-sm font-black font-mono text-gray-900 dark:text-slate-100">{handoverPin}</span>
            </div>
            <div className="p-2 rounded-xl bg-gray-100 dark:bg-[#16223A]">
              <QRCodeSVG value={`https://kasma.et/tracking/${order ? order.id : id}`} size={44} />
            </div>
          </div>
        </div>

        {/* Delivery Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800/90 space-y-1">
            <span className="font-bold text-gray-500 uppercase text-[10px] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#0052FF]" />
              <span>{language === 'en' ? 'Shipping Destination' : 'የማድረሻ አድራሻ'}</span>
            </span>
            <p className="font-bold text-gray-900 dark:text-slate-100 mt-1">
              {order?.shippingAddress || 'Bole, Addis Ababa'}
            </p>
            {order?.coordinates && (
              <div className="pt-1 flex items-center gap-2">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-[#0052FF] dark:text-blue-300 border border-blue-200 dark:border-blue-900/40">
                  📍 GPS: {order.coordinates.lat.toFixed(4)}°N, {order.coordinates.lng.toFixed(4)}°E
                </span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${order.coordinates.lat},${order.coordinates.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-bold text-[#0052FF] hover:underline flex items-center gap-0.5"
                >
                  <span>Google Maps</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            )}
            <p className="text-[11px] text-gray-400">
              Recipient: {order?.customerName} (📞 {order?.customerPhone})
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800/90 space-y-1">
            <span className="font-bold text-gray-500 uppercase text-[10px] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              <span>{language === 'en' ? 'Estimated Delivery' : 'የሚደርስበት ግምት'}</span>
            </span>
            <p className="font-bold text-gray-900 dark:text-slate-100 mt-1">
              {order?.deliveryPersonnel?.eta || '35-45 Minutes (Express Courier)'}
            </p>
            <p className="text-[11px] text-gray-400">
              Payment Rail:{' '}
              <span className="font-semibold text-gray-700 dark:text-slate-300">
                {order?.paymentMethod === 'COD'
                  ? (language === 'en' ? 'Cash on Delivery (COD)' : 'በዕቃ ርክክብ ጊዜ (COD)')
                  : (language === 'en' ? `Bank Transfer ${order?.paymentReference ? `(Ref: ${order.paymentReference})` : ''}` : `የባንክ ዝውውር ${order?.paymentReference ? `(${order.paymentReference})` : ''}`)}
              </span>
            </p>
            {order?.paymentReceipt && (
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 block mt-0.5">
                ✓ {language === 'en' ? 'Transfer Screenshot Attached' : 'የዝውውር ደረሰኝ ተያይዟል'}
              </span>
            )}
          </div>
        </div>

        {/* Assigned Express Courier Personnel Card */}
        <div id="confirmation-courier-card" className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-blue-500/10 border border-emerald-500/30 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-xs">
                <Truck className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="text-[11px] font-black uppercase text-emerald-700 dark:text-emerald-400 tracking-wider block">
                  {language === 'en' ? 'Assigned Express Courier' : 'የተመደበ ፈጣን መልዕክተኛ'}
                </span>
                <h4 className="font-black text-sm text-gray-900 dark:text-white">
                  {order?.deliveryPersonnel?.name || 'Dawit Bekele'}
                </h4>
              </div>
            </div>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
              {language === 'en' ? '⚡ DISPATCH EN ROUTE' : '⚡ በመንገድ ላይ'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-[#10192D]/80 border border-emerald-200/60 dark:border-emerald-900/40 space-y-0.5">
              <span className="text-[11px] text-gray-400 uppercase font-bold block">{language === 'en' ? 'Courier Mobile' : 'የመልዕክተኛ ስልክ'}</span>
              <a href={`tel:${order?.deliveryPersonnel?.phone || '+251911998877'}`} className="font-mono font-bold text-[#0052FF] hover:underline flex items-center gap-1">
                <Phone className="w-3 h-3" />
                <span>{order?.deliveryPersonnel?.phone || '+251 91 199 8877'}</span>
              </a>
            </div>
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-[#10192D]/80 border border-emerald-200/60 dark:border-emerald-900/40 space-y-0.5">
              <span className="text-[11px] text-gray-400 uppercase font-bold block">{language === 'en' ? 'Vehicle & Plate' : 'ተሽከርካሪ እና ታርጋ'}</span>
              <span className="font-semibold text-gray-800 dark:text-slate-200 truncate block">
                {order?.deliveryPersonnel?.vehicle || 'TVS Apache Electric Scooter (AA-3-48192)'}
              </span>
            </div>
          </div>
        </div>

        {/* Multi-Channel Notification Badges */}
        <div id="dispatch-notifications-status-card" className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/40 space-y-0.5">
            <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase block">📧 Email Dispatched</span>
            <p className="text-[11px] text-gray-600 dark:text-slate-400 truncate">{customerEmail || 'abebe@gmail.com'}</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-900/40 space-y-0.5">
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase block">📱 SMS Dispatched</span>
            <p className="text-[11px] text-gray-600 dark:text-slate-400 truncate">{order?.customerPhone || customerPhone || '+251 91 122 3344'}</p>
          </div>
          <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200/60 dark:border-sky-900/40 space-y-0.5">
            <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300 uppercase block">✈️ Telegram Alert</span>
            <p className="text-[11px] text-gray-600 dark:text-slate-400 truncate">@KasmaShopBot Sent</p>
          </div>
        </div>

        {/* Ordered Items */}
        <div className="space-y-3 pt-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-slate-100">
            {language === 'en' ? 'Items in this Shipment' : 'በትዕዛዙ ውስጥ ያሉ እቃዎች'}
          </h3>
          <div className="divide-y divide-gray-100 dark:divide-slate-800/90">
            {order?.items.map((item, idx) => (
              <div key={idx} className="py-3 flex items-center justify-between text-xs gap-3">
                <div className="flex items-center gap-3">
                  <img src={item.product.image} alt="" className="w-10 h-10 rounded-xl object-cover bg-gray-100" />
                  <div>
                    <p className="font-bold text-gray-900 dark:text-slate-100">{item.product.nameEn}</p>
                    <p className="text-[10px] text-gray-400">Variant: {item.variantName} • Qty: {item.quantity}</p>
                  </div>
                </div>
                <span className="font-black text-gray-900 dark:text-slate-100">
                  {(item.price * item.quantity).toLocaleString()} ETB
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800/90 flex justify-between text-sm font-black text-gray-900 dark:text-slate-100">
            <span>{language === 'en' ? 'Total Paid Amount' : 'የተከፈለው ጠቅላላ'}</span>
            <span className="text-[#0052FF]">{order?.total ? order.total.toLocaleString() : '0'} ETB</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 space-y-3">
          {/* Instant Multi-Channel Sharing (Telegram & WhatsApp) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleSendTelegram}
              className="py-3 px-4 rounded-xl bg-[#229ED9] hover:bg-[#1E88E5] text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{language === 'en' ? 'Send Order to Telegram' : 'ትዕዛዙን በቴሌግራም ላክ'}</span>
            </button>
            <button
              type="button"
              onClick={handleSendWhatsApp}
              className="py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{language === 'en' ? 'Send Order to WhatsApp' : 'ትዕዛዙን በዋትስአፕ ላክ'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => order && generateCustomerReceiptPDF(order, { language })}
            className="w-full py-3.5 px-4 rounded-xl border border-gray-200 dark:border-slate-700/80 bg-white dark:bg-[#16223A] hover:bg-gray-50 dark:hover:bg-zinc-750 text-gray-900 dark:text-slate-100 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer group"
          >
            <Download className="w-4 h-4 text-[#0052FF] group-hover:-translate-y-0.5 transition-transform" />
            <span>{language === 'en' ? 'Download Official Tax Receipt & Warranty (PDF)' : 'ህጋዊ የሽያጭ ደረሰኝ እና የዋስትና ሰነድ አውርድ (PDF)'}</span>
          </button>

          <div className="flex flex-col sm:flex-row gap-3">
            {isTelegramWebApp() && (
              <button
                type="button"
                onClick={closeTelegramMiniApp}
                className="flex-1 py-3.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <Send className="w-4 h-4 text-sky-400" />
                <span>{language === 'en' ? 'Return to Telegram' : 'ወደ ቴሌግራም ተመለስ'}</span>
              </button>
            )}
            <Link
              to={`/tracking/${order ? order.id : id}`}
              className="flex-1 py-3.5 px-4 rounded-xl bg-[#0052FF] hover:bg-blue-600 text-white font-black text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Truck className="w-4 h-4" />
              <span>{language === 'en' ? 'Track Live Dispatch' : 'ትዕዛዙን ተከታተል'}</span>
            </Link>
            <Link
              to="/"
              className="flex-1 py-3.5 px-4 rounded-xl bg-gray-100 dark:bg-[#16223A] hover:bg-gray-200 text-gray-900 dark:text-slate-100 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{language === 'en' ? 'Continue Shopping' : 'ግዢ ቀጥል'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
