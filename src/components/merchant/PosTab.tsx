import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Minus,
  Package,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
  Smartphone,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import { Merchant, Order, Product, Variant } from '../../types';
import { createDigitalWarrantyPass } from '../../lib/warrantyService';
import { generateCustomerReceiptPDF } from '../../lib/pdfGenerator';

interface PosTabProps {
  products: Product[];
  currentMerchant: Merchant;
  orders: Order[];
  language: 'en' | 'am';
  onOrderCreated?: (order: Order) => Promise<void> | void;
  showToast?: (message: string, type?: 'success' | 'warning' | 'info') => void;
}

interface PosCartLine {
  product: Product;
  variant: Variant;
  unitPrice: number;
  quantity: number;
}

export default function PosTab({
  products,
  currentMerchant,
  orders,
  language,
  onOrderCreated,
  showToast,
}: PosTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [cartLines, setCartLines] = useState<PosCartLine[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'TELEBIRR' | 'CBE_BIRR' | 'BANK'>('COD');
  const [discountEtb, setDiscountEtb] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastCompletedOrder, setLastCompletedOrder] = useState<Order | null>(null);

  const merchantProducts = useMemo(() => {
    return products.filter((p) => p.merchantId === currentMerchant.id);
  }, [products, currentMerchant.id]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return merchantProducts;
    return merchantProducts.filter((p) => {
      const matchesProduct =
        p.nameEn.toLowerCase().includes(q) ||
        p.nameAm.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q);
      const matchesSku = p.variants.some((v) => v.sku.toLowerCase().includes(q));
      return matchesProduct || matchesSku;
    });
  }, [merchantProducts, searchQuery]);

  const recentPosOrders = useMemo(() => {
    return orders
      .filter(
        (o) =>
          o.channel === 'POS' &&
          o.items.some((i) => (i.product.merchantId || 'm1') === currentMerchant.id)
      )
      .slice(0, 8);
  }, [orders, currentMerchant.id]);

  const subtotal = useMemo(
    () => cartLines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0),
    [cartLines]
  );
  const safeDiscount = Math.max(0, Math.min(subtotal, Number(discountEtb) || 0));
  const totalPayable = Math.max(0, subtotal - safeDiscount);

  const addVariantToSale = (product: Product, variant: Variant) => {
    const available = Number(variant.onHand || 0);
    if (available <= 0) {
      showToast?.(
        language === 'en' ? `SKU ${variant.sku} is out of stock.` : `SKU ${variant.sku} አልቋል።`,
        'warning'
      );
      return;
    }

    const unitPrice = Number((variant as any).price ?? product.price);
    setCartLines((prev) => {
      const idx = prev.findIndex((l) => l.variant.sku === variant.sku && l.product.id === product.id);
      if (idx >= 0) {
        const existing = prev[idx];
        if (existing.quantity >= available) {
          showToast?.(
            language === 'en'
              ? `Max available stock (${available}) reached for ${variant.sku}.`
              : `ከፍተኛው ክምችት (${available}) ደርሷል።`,
            'warning'
          );
          return prev;
        }
        return prev.map((l, i) => (i === idx ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [...prev, { product, variant, unitPrice, quantity: 1 }];
    });
  };

  const handleQuickSkuSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    for (const p of merchantProducts) {
      const exactVariant = p.variants.find((v) => v.sku.toLowerCase() === q);
      if (exactVariant) {
        addVariantToSale(p, exactVariant);
        setSearchQuery('');
        return;
      }
    }
  };

  const updateLineQty = (sku: string, delta: number) => {
    setCartLines((prev) =>
      prev
        .map((line) => {
          if (line.variant.sku !== sku) return line;
          const nextQty = line.quantity + delta;
          if (nextQty <= 0) return null;
          if (nextQty > line.variant.onHand) return line;
          return { ...line, quantity: nextQty };
        })
        .filter(Boolean) as PosCartLine[]
    );
  };

  const handleCompletePosSale = async () => {
    if (cartLines.length === 0) return;
    setIsSubmitting(true);
    try {
      const orderId = `POS-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
      const cleanName = customerName.trim() || (language === 'en' ? 'Walk-in Customer' : 'የሱቅ ደንበኛ');
      const cleanPhone = customerPhone.trim() || '0900000000';
      const nowIso = new Date().toISOString();

      const orderItems = cartLines.map((line) => ({
        product: line.product,
        sku: line.variant.sku,
        quantity: line.quantity,
        price: line.unitPrice,
      }));

      const newOrder: Order = {
        id: orderId,
        customerId: 'pos-walkin',
        customerName: cleanName,
        customerPhone: cleanPhone,
        shippingAddress: `In-Store POS Counter (${currentMerchant.storeName})`,
        items: orderItems,
        subtotal,
        shippingFee: 0,
        total: totalPayable,
        status: 'DELIVERED',
        paymentMethod,
        paymentId: `POS-PAY-${Date.now()}`,
        discountAmount: safeDiscount > 0 ? safeDiscount : undefined,
        createdAt: nowIso,
        deliveredAt: nowIso,
        channel: 'POS',
        escrowStatus: 'RELEASED_TO_MERCHANT',
      };

      newOrder.warranties = orderItems.map((item) => createDigitalWarrantyPass(newOrder, item));

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrder),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to record POS sale.');
      }

      const savedOrder: Order = data.order || newOrder;
      setLastCompletedOrder(savedOrder);
      setCartLines([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscountEtb(0);

      await onOrderCreated?.(savedOrder);
      showToast?.(
        language === 'en'
          ? `Walk-in sale #${savedOrder.id} recorded (${totalPayable.toLocaleString()} ETB)!`
          : `የሱቅ ሽያጭ #${savedOrder.id} ተመዝግቧል (${totalPayable.toLocaleString()} ብር)!`,
        'success'
      );
    } catch (err: any) {
      showToast?.(err?.message || 'Error recording walk-in sale.', 'warning');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-4 sm:p-5 shadow-xs">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-5 h-5 text-[#0052FF]" />
            <span>{language === 'en' ? 'Walk-In Counter POS' : 'የሱቅ ቀጥታ ሽያጭ (POS)'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'en'
              ? 'Record in-store sales, auto-deduct variant stock, issue Digital Warranties, and print customer receipts.'
              : 'በሱቅ ውስጥ የሚደረጉ ሽያጮችን ይመዝግቡ፣ ክምችት በራስ-ሰር ይቀንሱ እና ደረሰኝ ያትሙ።'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/50 px-3 py-1.5 rounded-xl shrink-0">
          <Package className="w-4 h-4" />
          <span>
            {merchantProducts.length} {language === 'en' ? 'Store Products' : 'የሱቅ ምርቶች'}
          </span>
        </div>
      </div>

      {/* Receipt Confirmation Banner */}
      {lastCompletedOrder && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-black text-emerald-900 dark:text-emerald-200">
                {language === 'en' ? 'Sale Recorded & Stock Updated' : 'ሽያጩ ተመዝግቧል ክምችቱም ተቀንሷል'} —{' '}
                <span className="font-mono">{lastCompletedOrder.id}</span>
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                {lastCompletedOrder.customerName} • {lastCompletedOrder.total.toLocaleString()} ETB ({lastCompletedOrder.paymentMethod})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => generateCustomerReceiptPDF(lastCompletedOrder, { language })}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer shrink-0 shadow-xs"
          >
            <Printer className="w-4 h-4" />
            <span>{language === 'en' ? 'Print / PDF Receipt' : 'ደረሰኝ አትም (PDF)'}</span>
          </button>
        </div>
      )}

      {/* Main 2-Column POS Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Product & SKU Selector */}
        <div className="lg:col-span-7 space-y-4">
          <form onSubmit={handleQuickSkuSubmit} className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'en'
                  ? 'Search product or scan exact SKU & press Enter...'
                  : 'ምርት ይፈልጉ ወይም SKU ቁጥር ያስገቡ...'
              }
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#10192D] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0052FF]"
            />
            <QrCode className="w-4 h-4 text-[#0052FF] absolute right-3.5 top-1/2 -translate-y-1/2" />
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
            {filteredProducts.map((product) => (
              <div
                key={product.id}
                className="bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-3.5 flex flex-col gap-2.5 shadow-2xs"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={product.image}
                    alt={product.nameEn}
                    className="w-12 h-12 rounded-xl object-cover bg-slate-100 dark:bg-[#16223A] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                      {language === 'en' ? product.nameEn : product.nameAm}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                      {product.brand} • {product.price.toLocaleString()} ETB
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {product.variants.map((variant) => {
                    const out = Number(variant.onHand || 0) <= 0;
                    return (
                      <button
                        key={variant.sku}
                        type="button"
                        disabled={out}
                        onClick={() => addVariantToSale(product, variant)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          out
                            ? 'border-slate-200 dark:border-slate-800 text-slate-400 bg-slate-50 dark:bg-[#0B1222]'
                            : 'border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 text-[#0052FF] dark:text-blue-300 hover:bg-[#0052FF] hover:text-white'
                        }`}
                      >
                        <Plus className="w-3 h-3" />
                        <span>{variant.name || variant.sku}</span>
                        <span className="font-mono opacity-80">({variant.onHand})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {filteredProducts.length === 0 && (
              <div className="col-span-full text-center py-10 text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-[#10192D] rounded-2xl border border-slate-200 dark:border-slate-800/90">
                {language === 'en' ? 'No matching store products found.' : 'ምንም ተዛማጅ ምርት አልተገኘም።'}
              </div>
            )}
          </div>
        </div>

        {/* Right: Counter Checkout Basket */}
        <div className="lg:col-span-5 bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/90 pb-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#0052FF]" />
              <span>{language === 'en' ? 'Counter Basket' : 'የሽያጭ ቅርጫት'}</span>
            </h3>
            <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
              {cartLines.reduce((s, l) => s + l.quantity, 0)} {language === 'en' ? 'items' : 'እቃዎች'}
            </span>
          </div>

          {/* Cart Line Items */}
          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {cartLines.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                {language === 'en'
                  ? 'Select a variant on the left to start a counter sale.'
                  : 'ሽያጭ ለመጀመር ከግራ በኩል ምርት ይምረጡ።'}
              </p>
            ) : (
              cartLines.map((line) => (
                <div
                  key={`${line.product.id}-${line.variant.sku}`}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1222] border border-slate-200/70 dark:border-slate-800/90"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {language === 'en' ? line.product.nameEn : line.product.nameAm}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {line.variant.sku} • {line.unitPrice.toLocaleString()} ETB
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateLineQty(line.variant.sku, -1)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-[#16223A] border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-mono font-black text-slate-900 dark:text-white">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateLineQty(line.variant.sku, 1)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-[#16223A] border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLineQty(line.variant.sku, -line.quantity)}
                      className="w-7 h-7 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Walk-in Buyer Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/90">
            <div>
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                <User className="w-3 h-3" />
                <span>{language === 'en' ? 'Customer (Optional)' : 'የደንበኛ ስም (አማራጭ)'}</span>
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={language === 'en' ? 'Walk-in Customer' : 'የሱቅ ደንበኛ'}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#0B1222] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0052FF]"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                <Smartphone className="w-3 h-3" />
                <span>{language === 'en' ? 'Phone (For Warranty)' : 'ስልክ (ለዋስትና)'}</span>
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="0912345678"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#0B1222] text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-[#0052FF]"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-1.5">
              {language === 'en' ? 'Payment Collected' : 'የክፍያ ዘዴ'}
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'COD', label: language === 'en' ? 'Cash' : 'ጥሬ ገንዘብ', icon: Wallet },
                { id: 'TELEBIRR', label: 'Telebirr', icon: Smartphone },
                { id: 'CBE_BIRR', label: 'CBE Birr', icon: CreditCard },
                { id: 'BANK', label: language === 'en' ? 'Bank' : 'ባንክ', icon: CreditCard },
              ].map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id as any)}
                    className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 cursor-pointer transition-all ${
                      active
                        ? 'border-[#0052FF] bg-blue-50 dark:bg-blue-950/40 text-[#0052FF] dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#0B1222] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="truncate max-w-full">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Totals & Discount */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800/90 text-xs">
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>{language === 'en' ? 'Subtotal' : 'ንዑስ ድምር'}</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {subtotal.toLocaleString()} ETB
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-slate-400">
                {language === 'en' ? 'Counter Discount (ETB)' : 'ቅናሽ (ብር)'}
              </span>
              <input
                type="number"
                min={0}
                max={subtotal}
                value={discountEtb}
                onChange={(e) => setDiscountEtb(Math.max(0, Number(e.target.value) || 0))}
                className="w-28 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#0B1222] text-right font-mono text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex justify-between items-center text-sm font-black pt-1.5 border-t border-slate-100 dark:border-slate-800/90">
              <span className="text-slate-900 dark:text-white">
                {language === 'en' ? 'Total Payable' : 'ጠቅላላ ክፍያ'}
              </span>
              <span className="text-lg font-mono text-[#0052FF] dark:text-blue-400">
                {totalPayable.toLocaleString()} ETB
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={cartLines.length === 0 || isSubmitting}
            onClick={handleCompletePosSale}
            className="w-full py-3 rounded-xl bg-[#0052FF] hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider cursor-pointer transition-all shadow-sm flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isSubmitting
                ? language === 'en'
                  ? 'Recording Sale...'
                  : 'በመመዝገብ ላይ...'
                : language === 'en'
                  ? `Complete Walk-In Sale • ${totalPayable.toLocaleString()} ETB`
                  : `ሽያጩን አጠናቅቅ • ${totalPayable.toLocaleString()} ብር`}
            </span>
          </button>
        </div>
      </div>

      {/* Recent Walk-In POS Sales */}
      {recentPosOrders.length > 0 && (
        <div className="bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            {language === 'en' ? 'Recent In-Store POS Sales' : 'የቅርብ ጊዜ የሱቅ ሽያጮች'}
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recentPosOrders.map((o) => (
              <div key={o.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-mono font-bold text-slate-900 dark:text-white truncate">{o.id}</p>
                  <p className="text-slate-500 dark:text-slate-400 truncate">
                    {o.customerName} • {o.items.length} item(s) • {o.paymentMethod}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono font-black text-[#0052FF] dark:text-blue-400">
                    {o.total.toLocaleString()} ETB
                  </span>
                  <button
                    type="button"
                    onClick={() => generateCustomerReceiptPDF(o, { language })}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#16223A] hover:bg-slate-200 dark:hover:bg-[#1E2D4A] text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{language === 'en' ? 'Receipt' : 'ደረሰኝ'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
