import React, { useState, useEffect } from 'react';
import { LazyImage } from '../../components/LazyImage';
import { useNavigate, Link } from 'react-router-dom';
import { useShop } from '../../context/ShopContext';
import { SUB_CITIES } from '../../constants/locations';
import { Order } from '../../types';
import { uploadMediaFile } from '../../utils/mediaUpload';
import { AddisLocationPicker } from '../../components/checkout/AddisLocationPicker';
import { GoogleIcon, FacebookIcon } from '../../components/checkout/CheckoutAuthModal';
import { isTelegramWebApp, requestTelegramContact, triggerHaptic } from '../../utils/telegramWebApp';
import {
  ShieldCheck,
  Truck,
  MapPin,
  Phone,
  User,
  CheckCircle,
  AlertCircle,
  Lock,
  ArrowLeft,
  CreditCard,
  Building,
  Sparkles,
  Smartphone,
  Navigation,
  CheckCircle2,
  KeyRound,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  Upload,
  Copy,
  Check,
  FileText,
  Image as ImageIcon,
  Send
} from 'lucide-react';
import { KASMA_BANK_ACCOUNTS } from '../../constants/contacts';
import type { SupportedBankId } from '../../constants/bankAccounts';

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    cart,
    cartSubtotal,
    discountAmount,
    appliedPromo,
    language,
    customerName,
    customerPhone,
    customerEmail,
    isCustomerLoggedIn,
    loginCustomer,
    loginWithSocial,
    logoutCustomer,
    addOrder,
    showToast,
    isTelegramMiniApp,
    telegramUser
  } = useShop();

  const [name, setName] = useState(() => {
    if (customerName) return customerName;
    if (telegramUser) {
      return `${telegramUser.first_name || ''} ${telegramUser.last_name || ''}`.trim() || telegramUser.username || '';
    }
    return '';
  });
  const [phone, setPhone] = useState(customerPhone || '+251 9');
  const [email, setEmail] = useState(customerEmail || '');
  const [selectedSubCityId, setSelectedSubCityId] = useState('bole');
  const [landmark, setLandmark] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>({ lat: 8.9953, lng: 38.7885 });
  const [gateNotes, setGateNotes] = useState('');
  const [specificAddress, setSpecificAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'BANK_TRANSFER'>('COD');
  const [selectedBank, setSelectedBank] = useState<SupportedBankId>('CBE');
  const [receiptFile, setReceiptFile] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string>('');
  const [paymentReference, setPaymentReference] = useState<string>('');
  const [copiedBankAcc, setCopiedBankAcc] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const KASMA_ACCOUNTS = KASMA_BANK_ACCOUNTS;

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(language === 'en' ? 'Please upload an image receipt (JPEG/PNG/WebP).' : 'እባክዎን የፎቶ ደረሰኝ ያስገቡ።', 'warning');
      return;
    }
    setReceiptFileName(file.name);
    try {
      const uploaded = await uploadMediaFile(file, 'receipts');
      setReceiptFile(uploaded.url);
      showToast(language === 'en' ? 'Payment receipt attached successfully!' : 'የክፍያ ደረሰኝ በተሳካ ሁኔታ ተያይዟል!', 'success');
    } catch (err: any) {
      showToast(err?.message || (language === 'en' ? 'Failed to upload receipt.' : 'ደረሰኙን መጫን አልተቻለም።'), 'error');
    }
  };

  const handleUseDemoReceipt = () => {
    const demoSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="%230F172A"/><rect x="20" y="20" width="360" height="260" rx="16" fill="%231E293B" stroke="%2338BDF8" stroke-width="2"/><text x="40" y="60" fill="%2338BDF8" font-family="sans-serif" font-weight="bold" font-size="16">CBE BIRR / TELEBIRR TRANSFER</text><text x="40" y="95" fill="%2394A3B8" font-family="sans-serif" font-size="12">Payer: ${name.trim() || 'Customer'} (${phone.trim()})</text><text x="40" y="125" fill="%2394A3B8" font-family="sans-serif" font-size="12">Recipient: Kasma Tech Shop Enterprise</text><text x="40" y="155" fill="%2334D399" font-family="sans-serif" font-weight="bold" font-size="15">Amount: ${orderTotal.toLocaleString()} ETB</text><text x="40" y="185" fill="%23E2E8F0" font-family="monospace" font-size="13">Ref: TX-${selectedBank}-${Date.now().toString().slice(-6)}</text><text x="40" y="215" fill="%23A855F7" font-family="sans-serif" font-size="11">Status: SUCCESSFUL / VERIFIED</text><circle cx="340" cy="60" r="16" fill="%2310B981"/><path d="M333 60l5 5 10-10" stroke="white" stroke-width="3" fill="none"/></svg>`;
    setReceiptFile(demoSvg);
    setReceiptFileName(`${selectedBank.toLowerCase()}_transfer_receipt.png`);
    if (!paymentReference) {
      setPaymentReference(`FT${Date.now().toString().slice(-8)}`);
    }
    showToast(language === 'en' ? 'Demo transfer receipt attached!' : 'የናሙና ክፍያ ደረሰኝ ተያይዟል!', 'info');
  };

  const handleCopyAccount = (acc: string, bankLabel: string) => {
    navigator.clipboard?.writeText(acc);
    setCopiedBankAcc(acc);
    setTimeout(() => setCopiedBankAcc(null), 2000);
    showToast(language === 'en' ? `${bankLabel} account copied: ${acc}` : `${bankLabel} ሂሳብ ቁጥር ተገልብጧል: ${acc}`, 'success');
  };

  // Inline Checkout Sign-In Gate State (when unauthenticated)
  const [authTab, setAuthTab] = useState<'SMS_OTP' | 'PASSWORD' | 'REGISTER'>('SMS_OTP');
  const [authPhone, setAuthPhone] = useState('+251 9');
  const [authOtpInput, setAuthOtpInput] = useState('');
  const [authOtpSent, setAuthOtpSent] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authShowPassword, setAuthShowPassword] = useState(false);
  const [authRegName, setAuthRegName] = useState('');
  const [authRegPhone, setAuthRegPhone] = useState('+251 9');
  const [authRegEmail, setAuthRegEmail] = useState('');
  const [authRegPassword, setAuthRegPassword] = useState('');
  const [authCountdown, setAuthCountdown] = useState(0);

  // Sync recipient state when customer logs in
  useEffect(() => {
    if (isCustomerLoggedIn) {
      if (customerName) setName(customerName);
      if (customerPhone) setPhone(customerPhone);
      if (customerEmail) setEmail(customerEmail);
      setIsPhoneVerified(true);
    }
  }, [isCustomerLoggedIn, customerName, customerPhone, customerEmail]);

  useEffect(() => {
    let timer: any;
    if (authCountdown > 0) {
      timer = setInterval(() => {
        setAuthCountdown(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [authCountdown]);

  const handleAuthSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanPhone = authPhone.trim().replace(/\s+/g, '');
    const isEthPhone = /^(\+2519|\+2517|09|07)\d{8}$/.test(cleanPhone);
    if (!isEthPhone) {
      showToast(
        language === 'en'
          ? 'Please enter a valid Ethiopian mobile number (09... or 07...).'
          : 'እባክዎን ትክክለኛ የኢትዮጵያ ስልክ ቁጥር (09... ወይም 07...) ያስገቡ።',
        'warning'
      );
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/sms/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch SMS code');
      setAuthOtpSent(true);
      setAuthCountdown(60);
      if (data.devOtp) setAuthOtpInput(data.devOtp);
      showToast(
        language === 'en'
          ? `SMS code sent to ${cleanPhone}${data.devOtp ? ` (Demo Code: ${data.devOtp})` : ''}`
          : `የማረጋገጫ ኮድ ወደ ${cleanPhone} በኤስኤምኤስ ተልኳል`,
        'info'
      );
    } catch (err: any) {
      showToast(err.message || 'SMS dispatch failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAuthVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authOtpInput || authOtpInput.trim().length < 4) {
      showToast(language === 'en' ? 'Please enter the SMS code.' : 'እባክዎን ኮዱን ያስገቡ።', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      const cleanPhone = authPhone.trim().replace(/\s+/g, '');
      const res = await fetch('/api/sms/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone, otp: authOtpInput.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Invalid or expired code');
      loginCustomer(cleanPhone, data.user?.name || 'Verified Shopper');
      showToast(language === 'en' ? 'Phone verified! Proceeding to checkout.' : 'ስልክዎ ተረጋግጧል! ወደ ክፍያ በመቀጠል ላይ።', 'success');
    } catch (err: any) {
      showToast(err.message || 'Verification failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAuthPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || !authPassword.trim()) {
      showToast(language === 'en' ? 'Please enter your email/phone and password.' : 'እባክዎን ኢሜይል/ስልክ እና የምስጢር ቃል ያስገቡ።', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: authEmail.trim(), password: authPassword.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Invalid login credentials');
      if (data.token) localStorage.setItem('kasma_auth_token', data.token);
      if (data.user) {
        loginCustomer(data.user.phone || authEmail.trim(), data.user.name, data.user.email);
      } else {
        loginCustomer(authEmail.trim(), 'Kasma Shopper', authEmail.trim());
      }
      showToast(language === 'en' ? 'Signed in successfully!' : 'በተሳካ ሁኔታ ገብተዋል!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Login failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAuthRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authRegName.trim() || (!authRegPhone.trim() && !authRegEmail.trim()) || authRegPassword.length < 6) {
      showToast(language === 'en' ? 'Please complete all required fields (password min. 6 chars).' : 'እባክዎን ሁሉንም አስፈላጊ መረጃዎች ይሙሉ (የምስጢር ቃል ቢያንስ 6 ፊደላት)።', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: authRegName.trim(),
          phone: authRegPhone.trim().replace(/\s+/g, ''),
          email: authRegEmail.trim().toLowerCase() || `${authRegPhone.replace(/\D/g, '')}@kasma.et`,
          password: authRegPassword.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Registration failed');
      if (data.token) localStorage.setItem('kasma_auth_token', data.token);
      loginCustomer(authRegPhone.trim(), authRegName.trim(), authRegEmail.trim());
      showToast(language === 'en' ? 'Account created! Welcome to Kasma.' : 'መለያዎ ተፈጥሯል! እንኳን ወደ ካስማ በደህና መጡ።', 'success');
    } catch (err: any) {
      showToast(err.message || 'Registration failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cash on Delivery SMS Phone Verification State
  const [isPhoneVerified, setIsPhoneVerified] = useState<boolean>(() => Boolean(isCustomerLoggedIn));
  const [isSendingCodOtp, setIsSendingCodOtp] = useState<boolean>(false);
  const [isVerifyingCodOtp, setIsVerifyingCodOtp] = useState<boolean>(false);
  const [codOtpSent, setCodOtpSent] = useState<boolean>(false);
  const [codOtpInput, setCodOtpInput] = useState<string>('');

  const handleSendCodOtp = async () => {
    const cleanPhone = phone.trim().replace(/\s+/g, '');
    const isEthPhone = /^(\+2519|\+2517|09|07)\d{8}$/.test(cleanPhone);
    if (!isEthPhone) {
      showToast(
        language === 'en'
          ? 'Please enter a valid Ethiopian mobile number (09... or 07...) first.'
          : 'እባክዎን መጀመሪያ ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ።',
        'warning'
      );
      return;
    }
    setIsSendingCodOtp(true);
    try {
      const res = await fetch('/api/sms/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch SMS code');
      setCodOtpSent(true);
      showToast(
        language === 'en'
          ? `Verification code dispatched via SMS to ${cleanPhone}${data.devOtp ? ` (Sandbox Code: ${data.devOtp})` : ''}`
          : `የማረጋገጫ ኮድ ወደ ${cleanPhone} በኤስኤምኤስ ተልኳል`,
        'info'
      );
    } catch (err: any) {
      showToast(err.message || 'SMS dispatch failed', 'error');
    } finally {
      setIsSendingCodOtp(false);
    }
  };

  const handleVerifyCodOtp = async () => {
    if (!codOtpInput || codOtpInput.trim().length < 4) {
      showToast(language === 'en' ? 'Please enter the code received via SMS.' : 'እባክዎን ኮዱን ያስገቡ።', 'warning');
      return;
    }
    setIsVerifyingCodOtp(true);
    try {
      const res = await fetch('/api/sms/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim().replace(/\s+/g, ''), otp: codOtpInput.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid code');
      setIsPhoneVerified(true);
      setCodOtpSent(false);
      showToast(
        language === 'en' ? '✅ Phone verified! Order authorized for Cash on Delivery.' : '✅ ስልክዎ ተረጋግጧል!',
        'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Verification failed', 'error');
    } finally {
      setIsVerifyingCodOtp(false);
    }
  };

  const selectedSubCity = SUB_CITIES.find(s => s.id === selectedSubCityId) || SUB_CITIES[0];
  const shippingFee = selectedSubCity.fee;
  const orderTotal = Math.max(0, cartSubtotal + shippingFee - discountAmount);

  if (cart.length === 0) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white dark:bg-[#10192D] rounded-3xl border border-slate-200 dark:border-slate-800/90 text-center space-y-4">
        <h2 className="text-lg font-black text-gray-900 dark:text-slate-100">
          {language === 'en' ? 'Cart is Empty' : 'ጋሪው ባዶ ነው'}
        </h2>
        <p className="text-xs text-gray-500">
          {language === 'en' ? 'Please add products to your cart before proceeding to checkout.' : 'እባክዎን ክፍያ ከመፈጸምዎ በፊት እቃዎችን ወደ ጋሪዎ ይጨምሩ።'}
        </p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 rounded-xl bg-[#0052FF] text-white text-xs font-bold shadow-md"
        >
          {language === 'en' ? 'Return to Catalog' : 'ወደ ካታሎግ ተመለስ'}
        </Link>
      </div>
    );
  }

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isCustomerLoggedIn) {
      showToast(
        language === 'en'
          ? 'Please sign in with Google, Facebook, or your Ethiopian mobile number first.'
          : 'እባክዎ በመጀመሪያ በጉግል፣ በፌስቡክ ወይም በስልክ ቁጥርዎ ይግቡ።',
        'warning'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Validation
    const cleanPhone = phone.trim().replace(/\s+/g, '');
    const cleanName = name.trim();
    const cleanLandmark = landmark.trim();

    if (!cleanName) {
      showToast(language === 'en' ? 'Recipient Full Name is required.' : 'እባክዎን ሙሉ ስምዎን ያስገቡ።', 'warning');
      return;
    }

    if (!cleanLandmark) {
      showToast(
        language === 'en'
          ? 'Known Landmark / Area is required for Ethiopian delivery (e.g. Behind Edna Mall, Near Medhanialem Church).'
          : 'እባክዎን የሚታወቅ መለያ ቦታ ያስገቡ (ለምሳሌ፡ ከኤድና ሞል ጀርባ፣ ከመድኃኔዓለም ቤተክርስቲያን አጠገብ)።',
        'warning'
      );
      return;
    }

    const isEthPhone = /^(\+2519|\+2517|09|07)\d{8}$/.test(cleanPhone);
    if (!isEthPhone) {
      showToast(
        language === 'en'
          ? 'Valid Ethiopian mobile number required (+251 9... / +251 7... or 09... / 07...).'
          : 'ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ (+2519... ወይም 09...)።',
        'warning'
      );
      return;
    }

    setIsSubmitting(true);

    try {
      // Initialize transaction reference
      const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
      const txRef = `KASMA-${paymentMethod.slice(0, 3)}-${Date.now().toString(36).toUpperCase()}`;

      let verificationPin: string | undefined = undefined;
      let chapaCheckoutUrl: string | undefined = undefined;

      try {
        const token = localStorage.getItem('kasma_auth_token') || localStorage.getItem('kasma_admin_token') || localStorage.getItem('kasma_merchant_token');
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const payInitRes = await fetch('/api/payment/initialize', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            orderId,
            amount: orderTotal,
            currency: 'ETB',
            paymentMethod,
            customerPhone: cleanPhone,
            customerName: cleanName,
            subCity: selectedSubCity.nameEn,
            landmark: cleanLandmark
          })
        });

        const payInitData = await payInitRes.json();
        if (payInitData.token) {
          localStorage.setItem('kasma_auth_token', payInitData.token);
        }
        if (payInitData.verificationPin) {
          verificationPin = payInitData.verificationPin;
        }
        if (payInitData.checkoutUrl) {
          chapaCheckoutUrl = payInitData.checkoutUrl;
        }
      } catch (err) {
        console.warn('Payment init warning:', err);
      }

      const formattedAddress = [
        `${selectedSubCity.nameEn} (${selectedSubCity.nameAm})`,
        cleanLandmark,
        gateNotes.trim() ? `Gate: ${gateNotes.trim()}` : '',
        specificAddress.trim() ? `Building: ${specificAddress.trim()}` : '',
        coordinates ? `GPS: (${coordinates.lat.toFixed(5)}, ${coordinates.lng.toFixed(5)})` : ''
      ].filter(Boolean).join(', ');

      const finalPin = verificationPin || String(Math.floor(1000 + Math.random() * 9000));

      const newOrder: Order = {
        id: orderId,
        customerId: `cust-${Date.now()}`,
        customerName: cleanName,
        customerPhone: cleanPhone,
        items: [...cart],
        subtotal: cartSubtotal,
        shippingFee,
        total: orderTotal,
        status: paymentMethod === 'COD' ? 'PROCESSING' : (receiptFile ? 'PROCESSING' : 'PENDING_PAYMENT'),
        paymentMethod,
        paymentId: txRef,
        paymentReceipt: receiptFile || undefined,
        paymentReference: paymentReference.trim() || undefined,
        shippingAddress: formattedAddress,
        subCity: selectedSubCity.nameEn,
        landmark: cleanLandmark,
        coordinates: coordinates || undefined,
        gateNotes: gateNotes.trim() || undefined,
        createdAt: new Date().toISOString(),
        channel: isTelegramMiniApp ? 'TELEGRAM_MINI_APP' : 'WEB',
        telegramUserId: telegramUser?.id,
        telegramUsername: telegramUser?.username,
        discountCode: appliedPromo?.code,
        discountAmount,
        handoverPin: finalPin,
        codVerificationPin: finalPin,
        codPhoneConfirmed: isPhoneVerified,
      };

      // Record order via backend API
      try {
        await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newOrder)
        });
      } catch (err) {
        console.warn('Backend order recording error, fallback to local store:', err);
      }

      addOrder(newOrder);

      showToast(
        language === 'en'
          ? (paymentMethod === 'COD'
            ? `Order #${orderId} confirmed! Courier Verification PIN: ${finalPin}`
            : `Order #${orderId} placed! Transfer receipt attached for review.`)
          : (paymentMethod === 'COD'
            ? `ትዕዛዝ #${orderId} ተረጋግጧል! የማረጋገጫ ፒን: ${finalPin}`
            : `ትዕዛዝ #${orderId} በክፍያ ደረሰኝ ተልኳል!`),
        'success'
      );

      navigate(`/order-confirmation/${orderId}`);
    } catch (err: any) {
      showToast(err.message || 'Failed to place order', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-gray-500">
        <Link to="/cart" className="hover:text-[#0052FF] font-medium flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{language === 'en' ? 'Back to Cart' : 'ወደ ጋሪ ተመለስ'}</span>
        </Link>
        <span>/</span>
        <span className="text-gray-900 dark:text-slate-100 font-bold">
          {language === 'en' ? 'Secure Checkout' : 'ክፍያ መፈጸሚያ'}
        </span>
      </nav>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: If Not Logged In, Render Checkout Authentication Gate */}
        {!isCustomerLoggedIn ? (
          <div className="lg:col-span-7 space-y-6">
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 shadow-sm space-y-6">

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#0052FF] flex items-center justify-center shrink-0 shadow-xs">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#0052FF] bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-900/60">
                      {language === 'en' ? 'Step 1 of 2: Customer Identity' : 'ደረጃ 1 ከ 2፡ የማንነት ማረጋገጫ'}
                    </span>
                  </div>
                  <h2 className="text-xl font-black text-gray-900 dark:text-slate-100 mt-1">
                    {language === 'en' ? 'Sign In to Complete Your Order' : 'ትዕዛዝዎን ለማጠናቀቅ እባክዎ ይግቡ'}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {language === 'en'
                      ? 'Please sign in with Google, Facebook, or your Ethiopian mobile number to unlock 1-click Addis courier dispatch, SMS delivery tracking, and digital warranty protection.'
                      : 'የአዲስ አበባ ፈጣን ማጓጓዣ፣ የቀጥታ ክትትል እና የዲጂታል ዋስትና ለማግኘት በጉግል፣ በፌስቡክ ወይም በስልክ ቁጥርዎ ይግቡ።'}
                  </p>
                </div>
              </div>

              {/* Telegram Mini App Fast Sign-In Shortcut */}
              {isTelegramMiniApp && telegramUser && (
                <button
                  type="button"
                  id="telegram-tma-buyer-login"
                  onClick={() => {
                    const tgName = `${telegramUser.first_name || ''} ${telegramUser.last_name || ''}`.trim() || telegramUser.username || 'Telegram User';
                    loginCustomer(customerPhone || '+251 91 123 4567', tgName, `${telegramUser.username || 'user'}@telegram.org`);
                    showToast(
                      language === 'en'
                        ? `Welcome ${telegramUser.first_name}! Logged in via Telegram.`
                        : `እንኳን ደህና መጡ ${telegramUser.first_name}! በቴሌግራም ገብተዋል።`,
                      'success'
                    );
                  }}
                  className="w-full py-3 px-3.5 rounded-2xl bg-gradient-to-r from-sky-500/15 via-[#229ED9]/15 to-blue-600/15 hover:from-sky-500/25 hover:to-blue-600/25 border border-sky-400/40 text-gray-900 dark:text-slate-100 font-bold text-xs flex items-center justify-between transition-all cursor-pointer shadow-xs active:scale-[0.99] group"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-[#229ED9] text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                      <Send className="w-4 h-4 fill-white" />
                    </span>
                    <div className="text-left">
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-xs text-[#229ED9] dark:text-sky-400">
                          {language === 'en' ? '⚡ 1-Tap Continue with Telegram' : '⚡ በ1-ጠቅታ በቴሌግራም ቀጥል'}
                        </span>
                        <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-sky-500/20 text-sky-700 dark:text-sky-300 font-extrabold uppercase">
                          Verified
                        </span>
                      </div>
                      <span className="block text-[10px] text-gray-500 dark:text-slate-400 font-medium">
                        {telegramUser.first_name} {telegramUser.last_name || ''} {telegramUser.username ? `(@${telegramUser.username})` : ''}
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#229ED9] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>
              )}

              {/* Quick Demo Buyer Shortcut: Abebe Kebede (No-Click Barrier) */}
              <button
                type="button"
                id="demo-abebe-buyer-login"
                onClick={() => {
                  loginCustomer('+251911223344', 'Abebe Kebede', 'abebe@gmail.com');
                  showToast(
                    language === 'en' ? 'Welcome Abebe! Fast-tracked to checkout.' : 'እንኳን ደህና መጡ አበበ! ወደ ክፍያ ገጽ በመሸጋገር ላይ።',
                    'success'
                  );
                }}
                className="w-full py-3 px-3.5 rounded-2xl bg-gradient-to-r from-blue-600/10 via-[#0052FF]/10 to-indigo-600/15 hover:from-blue-600/20 hover:to-indigo-600/25 border border-blue-500/30 text-gray-900 dark:text-slate-100 font-bold text-xs flex items-center justify-between transition-all cursor-pointer shadow-xs active:scale-[0.99] group"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#0052FF] text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                    <Sparkles className="w-4 h-4 text-amber-300" />
                  </span>
                  <div className="text-left">
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-xs text-[#0052FF] dark:text-blue-400">
                        {language === 'en' ? '⚡ 1-Tap Fast Sign In as Abebe' : '⚡ በ1-ጠቅታ እንደ አበበ (ገዢ) ይግቡ'}
                      </span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-[#0052FF] dark:bg-[#F5A623]/20 text-[#0052FF] dark:text-[#F5A623] font-extrabold uppercase">
                        Buyer
                      </span>
                    </div>
                    <span className="block text-[10px] text-gray-500 dark:text-slate-400 font-medium">
                      Abebe Kebede • +251 91 122 3344 • abebe@gmail.com
                    </span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#0052FF] shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </button>

              {/* Fast Social Sign-In: Google & Facebook */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    setIsSubmitting(true);
                    try {
                      await loginWithSocial('google', {
                        name: 'Google Customer',
                        email: 'shopper@gmail.com',
                        phone: '+251 91 188 9900'
                      });
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  disabled={isSubmitting}
                  className="py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700/80 dark:border-zinc-750 hover:border-gray-400 dark:hover:border-zinc-600 bg-white dark:bg-[#142038] hover:bg-gray-50 dark:hover:bg-[#16223A] text-gray-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-xs disabled:opacity-60"
                >
                  <GoogleIcon className="w-4.5 h-4.5 shrink-0" />
                  <span>{language === 'en' ? 'Continue with Google' : 'በጉግል (Google) ቀጥል'}</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    setIsSubmitting(true);
                    try {
                      await loginWithSocial('facebook', {
                        name: 'Facebook Customer',
                        email: 'shopper@facebook.com',
                        phone: '+251 92 233 4455'
                      });
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  disabled={isSubmitting}
                  className="py-3 px-4 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold text-xs flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-xs disabled:opacity-60"
                >
                  <FacebookIcon className="w-4.5 h-4.5 shrink-0" />
                  <span>{language === 'en' ? 'Continue with Facebook' : 'በፌስቡክ (Facebook) ቀጥል'}</span>
                </button>
              </div>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-gray-200 dark:border-slate-800/90 w-full" />
                <span className="bg-white dark:bg-[#10192D] px-3 text-[10px] font-black uppercase text-gray-400 tracking-wider absolute">
                  {language === 'en' ? 'or sign in with Ethiopian phone / email' : 'ወይም በስልክ / ኢሜይል'}
                </span>
              </div>

              {/* Direct Auth Tabs */}
              <div className="flex rounded-xl bg-gray-100 dark:bg-[#16223A] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setAuthTab('SMS_OTP')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${authTab === 'SMS_OTP'
                    ? 'bg-white dark:bg-[#10192D] text-[#0052FF] shadow-xs'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-slate-200'
                    }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Phone SMS' : 'በስልክ ኮድ'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAuthTab('PASSWORD')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${authTab === 'PASSWORD'
                    ? 'bg-white dark:bg-[#10192D] text-[#0052FF] shadow-xs'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-slate-200'
                    }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Password' : 'የምስጢር ቃል'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAuthTab('REGISTER')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${authTab === 'REGISTER'
                    ? 'bg-white dark:bg-[#10192D] text-[#0052FF] shadow-xs'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-slate-200'
                    }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Sign Up' : 'ተመዝገብ'}</span>
                </button>
              </div>

              {/* Sub-tab 1: Phone SMS OTP */}
              {authTab === 'SMS_OTP' && (
                <div className="space-y-4">
                  {!authOtpSent ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 dark:text-slate-300 mb-1">
                          {language === 'en' ? 'Ethiopian Mobile Number (09... or 07...)' : 'የኢትዮጵያ ስልክ ቁጥር'}
                        </label>
                        <div className="relative flex items-center">
                          <span className="absolute left-3 text-xs font-black text-gray-500 dark:text-slate-400">
                            🇪🇹
                          </span>
                          <input
                            type="tel"
                            value={authPhone}
                            onChange={(e) => setAuthPhone(e.target.value)}
                            placeholder="+251 91 123 4567"
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 dark:border-zinc-750 bg-gray-50/50 dark:bg-[#16223A]/50 text-xs sm:text-sm font-mono font-bold text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleAuthSendOtp}
                        disabled={isSubmitting}
                        className="w-full py-3 rounded-xl bg-[#0052FF] hover:bg-blue-600 text-white font-black text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <span>{language === 'en' ? 'Send SMS Verification Code' : 'የማረጋገጫ ኮድ ላክ'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="p-3 bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl text-xs flex items-center justify-between">
                        <div>
                          <p className="font-bold text-blue-900 dark:text-blue-200">
                            {language === 'en' ? 'Code dispatched to:' : 'ኮድ የተላከበት:'}
                          </p>
                          <p className="font-mono text-xs text-blue-700 dark:text-blue-300 font-bold">{authPhone}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAuthOtpSent(false)}
                          className="text-[11px] font-bold text-[#0052FF] hover:underline cursor-pointer"
                        >
                          {language === 'en' ? 'Change' : 'ቀይር'}
                        </button>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 dark:text-slate-300 mb-1">
                          {language === 'en' ? 'Enter SMS Code' : 'የኤስኤምኤስ ኮዱን ያስገቡ'}
                        </label>
                        <input
                          type="text"
                          maxLength={6}
                          value={authOtpInput}
                          onChange={(e) => setAuthOtpInput(e.target.value)}
                          placeholder="123456"
                          autoFocus
                          className="w-full text-center tracking-[0.5em] text-lg font-mono font-black py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 dark:border-zinc-750 bg-white dark:bg-[#16223A] text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleAuthVerifyOtp}
                        disabled={isSubmitting}
                        className="w-full py-3 rounded-xl bg-[#0052FF] hover:bg-blue-600 text-white font-black text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{language === 'en' ? 'Verify & Continue to Checkout' : 'አረጋግጥ እና ወደ ክፍያ ቀጥል'}</span>
                      </button>

                      <div className="text-center">
                        <button
                          type="button"
                          disabled={authCountdown > 0 || isSubmitting}
                          onClick={() => handleAuthSendOtp()}
                          className="text-[11px] font-bold text-gray-500 hover:text-gray-900 dark:hover:text-slate-200 disabled:opacity-40 cursor-pointer"
                        >
                          {authCountdown > 0
                            ? `${language === 'en' ? 'Resend code in' : 'ኮድ በድጋሚ ለመላክ'} ${authCountdown}s`
                            : (language === 'en' ? 'Didn\'t receive code? Resend SMS' : 'ኮዱ አልደረሰዎትም? በድጋሚ ይላኩ')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Sub-tab 2: Password Sign In */}
              {authTab === 'PASSWORD' && (
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 dark:text-slate-300 mb-1">
                      {language === 'en' ? 'Email or Mobile Phone' : 'ኢሜይል ወይም ስልክ ቁጥር'}
                    </label>
                    <div className="relative flex items-center">
                      <Mail className="w-4 h-4 absolute left-3 text-gray-400" />
                      <input
                        type="text"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="customer@kasma.et or 0911234567"
                        className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 dark:border-zinc-750 bg-gray-50/50 dark:bg-[#16223A]/50 text-xs sm:text-sm font-medium text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 dark:text-slate-300 mb-1">
                      {language === 'en' ? 'Password' : 'የምስጢር ቃል'}
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-4 h-4 absolute left-3 text-gray-400" />
                      <input
                        type={authShowPassword ? 'text' : 'password'}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 dark:border-zinc-750 bg-gray-50/50 dark:bg-[#16223A]/50 text-xs sm:text-sm font-medium text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                      />
                      <button
                        type="button"
                        onClick={() => setAuthShowPassword(!authShowPassword)}
                        className="absolute right-3 text-gray-400 hover:text-gray-600"
                      >
                        {authShowPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAuthPasswordLogin}
                    disabled={isSubmitting}
                    className="w-full py-3 rounded-xl bg-[#0052FF] hover:bg-blue-600 text-white font-black text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <span>{language === 'en' ? 'Sign In & Continue to Checkout' : 'ይግቡ እና ወደ ክፍያ ቀጥል'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Sub-tab 3: Register */}
              {authTab === 'REGISTER' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 dark:text-slate-300 mb-1">
                      {language === 'en' ? 'Full Name' : 'ሙሉ ስም'}
                    </label>
                    <input
                      type="text"
                      value={authRegName}
                      onChange={(e) => setAuthRegName(e.target.value)}
                      placeholder="e.g. Abebe Bikila"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 dark:border-zinc-750 bg-gray-50/50 dark:bg-[#16223A]/50 text-xs sm:text-sm font-medium text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 dark:text-slate-300 mb-1">
                      {language === 'en' ? 'Mobile Phone' : 'ስልክ ቁጥር'}
                    </label>
                    <input
                      type="tel"
                      value={authRegPhone}
                      onChange={(e) => setAuthRegPhone(e.target.value)}
                      placeholder="+251 91 123 4567"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 dark:border-zinc-750 bg-gray-50/50 dark:bg-[#16223A]/50 text-xs sm:text-sm font-mono font-medium text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 dark:text-slate-300 mb-1">
                      {language === 'en' ? 'Email (Optional)' : 'ኢሜይል (አስፈላጊ ከሆነ)'}
                    </label>
                    <input
                      type="email"
                      value={authRegEmail}
                      onChange={(e) => setAuthRegEmail(e.target.value)}
                      placeholder="abebe@example.et"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 dark:border-zinc-750 bg-gray-50/50 dark:bg-[#16223A]/50 text-xs sm:text-sm font-medium text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 dark:text-slate-300 mb-1">
                      {language === 'en' ? 'Password (min. 6 characters)' : 'የምስጢር ቃል ይፍጠሩ'}
                    </label>
                    <input
                      type="password"
                      value={authRegPassword}
                      onChange={(e) => setAuthRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 dark:border-zinc-750 bg-gray-50/50 dark:bg-[#16223A]/50 text-xs sm:text-sm font-medium text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleAuthRegister}
                    disabled={isSubmitting}
                    className="w-full py-3 rounded-xl bg-black dark:bg-white text-white dark:text-black font-black text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <span>{language === 'en' ? 'Create Account & Continue' : 'መለያ ፍጠር እና ቀጥል'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800/90 text-[10px] text-gray-400 flex items-center justify-center gap-3">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0052FF] dark:text-[#F5A623]" />
                  <span>{language === 'en' ? '256-Bit SSL Encrypted' : 'ደህንነቱ የተጠበቀ'}</span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-blue-500" />
                  <span>Addis Ababa Courier Network</span>
                </span>
              </div>

            </div>
          </div>
        ) : (
          <div className="lg:col-span-7 space-y-6">

            {/* Authenticated Customer Banner */}
            <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-[#16223A] border border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                  ✓
                </div>
                <div>
                  <p className="font-extrabold text-blue-950 dark:text-blue-100">
                    {language === 'en' ? 'Signed In As' : 'የገቡበት መለያ'}: {name || customerName} ({phone || customerPhone})
                  </p>
                  <p className="text-[10.5px] text-slate-700 dark:text-slate-200 font-medium">
                    {language === 'en' ? 'Verified Account • Digital Warranty Active' : 'የተረጋገጠ መለያ • ዲጂታል ዋስትና ነቅቷል'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={logoutCustomer}
                className="text-xs font-bold text-gray-500 hover:text-rose-600 transition-colors cursor-pointer"
              >
                {language === 'en' ? 'Switch Account' : 'መለያ ቀይር'}
              </button>
            </div>

            {/* Section 1: Customer Contact */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 space-y-4 shadow-sm">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#0052FF]" />
                <h2 className="text-xs font-bold text-gray-900 dark:text-slate-100">
                  {language === 'en' ? '1. Recipient Information' : '1. የተቀባይ መረጃ'}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    {language === 'en' ? 'Full Name *' : 'ሙሉ ስም *'}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Abebe Bikila"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-800/90 bg-white dark:bg-[#0B1222] text-xs font-semibold text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    {language === 'en' ? 'Ethiopian Mobile Number *' : 'የስልክ ቁጥር *'}
                  </label>
                  <input
                    type="tel"
                    placeholder="+251 91 123 4567 or 0911234567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-800/90 bg-white dark:bg-[#0B1222] text-xs font-semibold text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                    required
                  />
                  {isTelegramWebApp() && (
                    <button
                      type="button"
                      onClick={async () => {
                        triggerHaptic('light');
                        const shared = await requestTelegramContact();
                        if (shared) {
                          setPhone(shared);
                          triggerHaptic('success');
                          showToast(
                            language === 'en' ? 'Phone number imported from Telegram!' : 'ስልክ ቁጥርዎ ከቴሌግራም ተሞልቷል!',
                            'success'
                          );
                        }
                      }}
                      className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0052FF]/10 hover:bg-[#0052FF]/20 text-[#0052FF] dark:text-[#F5A623] text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{language === 'en' ? 'Use Telegram Phone' : 'የቴሌግራም ስልክ ተጠቀም'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2: Localized Addis Ababa Delivery with Visual Landmark Drop-Pin */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 space-y-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#0052FF]" />
                  <h2 className="text-xs font-bold text-gray-900 dark:text-slate-100">
                    {language === 'en' ? '2. Delivery Routing & Drop-Pin' : '2. የማድረሻ አድራሻ እና ካርታ'}
                  </h2>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#0052FF] border border-blue-200 dark:border-blue-900/60">
                  {selectedSubCity.nameEn} • {shippingFee} ETB ({language === 'en' ? selectedSubCity.timeEn : selectedSubCity.timeAm})
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    {language === 'en' ? 'Select Sub-City (ክፍለ ከተማ) *' : 'ክፍለ ከተማ ይምረጡ *'}
                  </label>
                  <select
                    value={selectedSubCityId}
                    onChange={(e) => setSelectedSubCityId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-800/90 bg-white dark:bg-[#0B1222] text-xs font-semibold text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF] cursor-pointer"
                  >
                    {SUB_CITIES.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.nameEn} ({s.nameAm}) — {s.fee} ETB ({language === 'en' ? s.timeEn : s.timeAm})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Addis Ababa Visual Landmark & Neighborhood Drop-Pin (Leaflet / OpenStreetMap) */}
                <AddisLocationPicker
                  selectedSubCityId={selectedSubCityId}
                  onSubCityChange={(subCityId) => setSelectedSubCityId(subCityId)}
                  landmark={landmark}
                  onLandmarkChange={(newLandmark) => setLandmark(newLandmark)}
                  coordinates={coordinates}
                  onCoordinatesChange={(newCoords) => setCoordinates(newCoords)}
                  gateNotes={gateNotes}
                  onGateNotesChange={(newNotes) => setGateNotes(newNotes)}
                  language={language}
                />

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    {language === 'en' ? 'Confirmed Landmark / Area Description (መለያ ቦታ) *' : 'የሚታወቅ መለያ ቦታ *'}
                  </label>
                  <input
                    type="text"
                    placeholder={language === 'en' ? 'e.g. Behind Edna Mall, Near Medhanialem Church' : 'ምሳሌ፡ ከኤድና ሞል ጀርባ፣ ከመድኃኔዓለም ቤተክርስቲያን አጠገብ'}
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-800/90 bg-white dark:bg-[#0B1222] text-xs font-semibold text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    {language === 'en' ? 'Specific House / Building / Flat (Optional)' : 'የቤት ወይም ህንፃ ቁጥር (አማራጭ)'}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Noah Real Estate Block B, Flat 302"
                    value={specificAddress}
                    onChange={(e) => setSpecificAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-800/90 bg-white dark:bg-[#0B1222] text-xs font-semibold text-gray-900 dark:text-slate-100 outline-none focus:border-[#0052FF]"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Payment Method Selection */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 space-y-4 shadow-sm">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#0052FF]" />
                <h2 className="text-xs font-bold text-gray-900 dark:text-slate-100">
                  {language === 'en' ? '3. Select Ethiopian Payment Method' : '3. የክፍያ መንገድ ይምረጡ'}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Cash On Delivery */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('COD')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${paymentMethod === 'COD'
                    ? 'border-[#0052FF] bg-blue-50/60 dark:bg-blue-950/40 ring-2 ring-[#0052FF]/30'
                    : 'border-gray-200 dark:border-slate-800/90 hover:border-gray-300'
                    }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-black text-sm text-gray-900 dark:text-slate-100 flex items-center gap-1.5">
                        <span>💵</span>
                        <span>{language === 'en' ? 'Cash on Delivery (COD)' : 'በዕቃ ርክክብ ጊዜ የሚከፈል'}</span>
                      </span>
                      <span className="text-[10px] font-bold bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-300 px-2 py-0.5 rounded-full">
                        {language === 'en' ? 'Courier PIN' : 'የመልዕክተኛ ፒን'}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-1">
                      {language === 'en'
                        ? 'Pay in cash upon physical delivery by an AddisBay courier in Addis Ababa.'
                        : 'እቃው በአዲስ አበባ ባሉበት ቦታ ሲደርስ በጥሬ ገንዘብ ይክፈሉ።'}
                    </p>
                  </div>
                </button>

                {/* Bank Transfer & Telebirr Manual with Receipt Upload */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('BANK_TRANSFER')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${paymentMethod === 'BANK_TRANSFER'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-[#16223A] ring-2 ring-blue-600/30'
                    : 'border-gray-200 dark:border-slate-800/90 hover:border-gray-300'
                    }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-black text-sm text-gray-900 dark:text-slate-100 flex items-center gap-1.5">
                        <span>🏦</span>
                        <span>{language === 'en' ? 'Bank Transfer / Telebirr (Screenshot)' : 'የባንክ ዝውውር / ቴሌብር (ስክሪንሾት)'}</span>
                      </span>
                      <span className="text-[11px] font-bold bg-blue-100 dark:bg-blue-900 text-[#0B1D33] dark:text-slate-100 px-2 py-0.5 rounded-full">
                        {language === 'en' ? 'Receipt Upload' : 'ደረሰኝ ማያያዣ'}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-1">
                      {language === 'en'
                        ? 'Transfer to our local bank account (CBE / Awash) or Telebirr number and upload your payment screenshot.'
                        : 'ወደ ባንክ አካውንታችን (CBE / አዋሽ) ወይም ቴሌብር ቁጥራችን ልከው የክፍያ ደረሰኝ ስክሪንሾት ያያይዙ።'}
                    </p>
                  </div>
                </button>
              </div>

              {/* Bank Transfer Receipt Upload Panel */}
              {paymentMethod === 'BANK_TRANSFER' && (
                <div className="p-4 sm:p-5 rounded-2xl bg-blue-50/70 dark:bg-[#16223A] border border-slate-200 dark:border-slate-700/80 text-xs space-y-4">
                  <div>
                    <h4 className="font-black text-xs uppercase tracking-wider text-[#0B1D33] dark:text-slate-100">
                      {language === 'en' ? 'Official Payment Accounts' : 'ኦፊሴላዊ የክፍያ አካውንቶች'}
                    </h4>
                    <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-0.5">
                      {language === 'en'
                        ? 'Transfer the exact order total to any of the accounts below, then attach your transaction receipt.'
                        : 'የትዕዛዝዎን ጠቅላላ ሂሳብ ከታች ባሉት አካውንቶች ዝውውር አድርገው ደረሰኝ ያያይዙ።'}
                    </p>
                  </div>

                  {/* Account Selection Pills */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {KASMA_ACCOUNTS.map((acc) => (
                      <div
                        key={acc.id}
                        onClick={() => setSelectedBank(acc.id as SupportedBankId)}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${selectedBank === acc.id
                          ? 'border-blue-600 bg-white dark:bg-[#10192D] shadow-xs ring-1 ring-blue-500'
                          : 'border-slate-200 dark:border-slate-700/80 bg-white/60 dark:bg-[#10192D]/40 hover:bg-white dark:hover:bg-[#10192D]'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[11px] text-gray-900 dark:text-slate-100 block">
                            {language === 'en' ? acc.nameEn : acc.nameAm}
                          </span>
                          {!acc.isConfigured && (
                            <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 rounded shrink-0">
                              {language === 'en' ? 'Set in env' : 'ያልተዋቀረ'}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between mt-1.5 font-mono text-xs font-bold text-slate-700 dark:text-slate-200 gap-2">
                          <span className="truncate">{acc.account}</span>
                          <button
                            type="button"
                            disabled={!acc.isConfigured}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!acc.isConfigured) return;
                              handleCopyAccount(acc.account, acc.nameEn);
                            }}
                            className="p-1 rounded hover:bg-blue-100 dark:hover:bg-blue-900 text-gray-500 hover:text-blue-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                            title={acc.isConfigured ? (acc.id === 'TELEBIRR' ? 'Copy phone number' : 'Copy account number') : 'Account not configured in environment variables'}
                          >
                            {copiedBankAcc === acc.account ? (
                              <Check className="w-3.5 h-3.5 text-blue-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <span className="text-[11px] text-gray-400 block mt-0.5 truncate">{acc.holder}</span>
                      </div>
                    ))}
                  </div>

                  {/* Reference Number & Receipt Upload */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-700/80">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 dark:text-slate-300 uppercase mb-1">
                        {language === 'en' ? 'Bank FT / Telebirr Txn ID:' : 'የዝውውር ማረጋገጫ ቁጥር (FT ቁጥር)፡'}
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. FT2409817492 or TB849201"
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-slate-700/80 bg-white dark:bg-[#10192D] text-xs font-mono font-bold text-gray-900 dark:text-white uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-bold text-gray-700 dark:text-slate-300 uppercase">
                          {language === 'en' ? 'Attach Payment Screenshot:' : 'የክፍያ ደረሰኝ ስክሪንሾት ያያይዙ፡'}
                        </label>
                        <button
                          type="button"
                          onClick={handleUseDemoReceipt}
                          className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          {language === 'en' ? 'Use Demo Receipt' : 'የናሙና ደረሰኝ ተጠቀም'}
                        </button>
                      </div>

                      <label className="flex items-center justify-center gap-2 px-3 py-2 border-2 border-dashed border-slate-200 dark:border-slate-700/80 rounded-xl cursor-pointer hover:bg-blue-100/50 dark:hover:bg-blue-950/40 transition-colors bg-white dark:bg-[#10192D]">
                        <Upload className="w-4 h-4 text-blue-600" />
                        <span className="text-xs font-bold text-gray-700 dark:text-slate-300 truncate">
                          {receiptFileName || (language === 'en' ? 'Choose Screenshot Image' : 'ደረሰኝ ፎቶ ይምረጡ')}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleReceiptUpload}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Receipt Preview Thumbnail */}
                  {receiptFile && (
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <img loading="lazy" decoding="async" src={receiptFile} alt="Receipt preview" className="w-10 h-10 object-cover rounded-lg border border-gray-200" />
                        <div>
                          <span className="font-bold text-gray-900 dark:text-slate-100 block text-xs">{receiptFileName}</span>
                          <span className="text-[10px] text-blue-600 font-bold">✓ {language === 'en' ? 'Receipt attached & ready' : 'ደረሰኝ ተያይዟል'}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setReceiptFile(null);
                          setReceiptFileName('');
                        }}
                        className="text-xs text-rose-500 hover:underline font-bold cursor-pointer"
                      >
                        {language === 'en' ? 'Remove' : 'አስወግድ'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Cash on Delivery Notice */}
              {paymentMethod === 'COD' && (
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Smartphone className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div>
                      <p className="font-bold">
                        {language === 'en' ? 'Cash on Delivery Phone Verification' : 'የስልክ ቁጥር ማረጋገጫ'}
                      </p>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        {language === 'en'
                          ? 'To protect against fake orders, verify your Ethiopian mobile number via SMS OTP. A 6-digit handover PIN will be issued for delivery.'
                          : 'የውሸት ትዕዛዞችን ለመከላከል ስልክዎን በኤስኤምኤስ ያረጋግጡ። ርክክብ ሲፈጸም የሚያሳውቁት ባለ 6-አሃዝ ፒን ይላክልዎታል።'}
                      </p>
                    </div>
                  </div>

                  {/* Inline OTP Verification Widget */}
                  {isPhoneVerified ? (
                    <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#16223A] border border-slate-200 dark:border-slate-700/80 text-[#0B1D33] dark:text-slate-100 font-bold flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-[#0052FF] dark:text-[#F5A623]" />
                        <span>{language === 'en' ? `Phone Verified: ${phone}` : `ስልክ ተረጋግጧል: ${phone}`}</span>
                      </div>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-200 dark:bg-blue-900 text-blue-900 dark:text-blue-100">
                        AUTHENTICATED
                      </span>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-white dark:bg-[#10192D] border border-amber-200 dark:border-amber-900/60 space-y-2">
                      {!codOtpSent ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-gray-600 dark:text-slate-400 font-medium">
                            {language === 'en' ? 'Click below to receive a 6-digit SMS code:' : 'ባለ 6-አሃዝ ኮድ በኤስኤምኤስ ለመቀበል ይጫኑ:'}
                          </span>
                          <button
                            type="button"
                            onClick={handleSendCodOtp}
                            disabled={isSendingCodOtp}
                            className="px-3 py-1.5 bg-[#0052FF] hover:bg-blue-600 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 shrink-0"
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                            <span>{isSendingCodOtp ? (language === 'en' ? 'Sending...' : 'በመላክ ላይ...') : (language === 'en' ? 'Send SMS Code' : 'ኮድ ላክ')}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-gray-700 dark:text-slate-300">
                              {language === 'en' ? 'Enter 6-digit code sent to your phone:' : 'የተላከውን ባለ 6-አሃዝ ኮድ ያስገቡ:'}
                            </span>
                            <button
                              type="button"
                              onClick={handleSendCodOtp}
                              disabled={isSendingCodOtp}
                              className="text-[10px] font-bold text-[#0052FF] hover:underline cursor-pointer"
                            >
                              {language === 'en' ? 'Resend SMS' : 'እንደገና ላክ'}
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              maxLength={6}
                              placeholder="• • • • • •"
                              value={codOtpInput}
                              onChange={(e) => setCodOtpInput(e.target.value)}
                              className="flex-1 px-3 py-2 bg-gray-50 dark:bg-[#16223A] border border-gray-300 dark:border-slate-700/80 rounded-xl text-xs font-mono font-bold tracking-widest text-center text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0052FF]"
                            />
                            <button
                              type="button"
                              onClick={handleVerifyCodOtp}
                              disabled={isVerifyingCodOtp}
                              className="px-4 py-2 bg-[#0052FF] hover:bg-blue-600 text-white rounded-xl font-bold text-xs cursor-pointer shadow-xs disabled:opacity-50"
                            >
                              {isVerifyingCodOtp ? '...' : (language === 'en' ? 'Verify PIN' : 'አረጋግጥ')}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Right Column: Order Confirmation Summary */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-6 rounded-3xl bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 space-y-5 shadow-sm">
            <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-slate-100">
              {language === 'en' ? 'Checkout Summary' : 'የትዕዛዝ ማጠቃለያ'}
            </h2>

            {/* Line items preview */}
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {cart.map(item => (
                <div key={item.sku} className="flex items-center justify-between text-xs gap-3">
                  <div className="flex items-center gap-2.5 truncate">
                    <LazyImage src={item.product.image} alt="" className="w-9 h-9 rounded-lg object-cover" containerClassName="w-9 h-9 rounded-lg bg-gray-100 shrink-0" />
                    <div className="truncate">
                      <p className="font-bold text-gray-900 dark:text-slate-100 truncate">{item.product.nameEn}</p>
                      <p className="text-[10px] text-gray-400">Qty: {item.quantity} • {item.variantName}</p>
                    </div>
                  </div>
                  <span className="font-black shrink-0 text-gray-900 dark:text-slate-100">
                    {(item.price * item.quantity).toLocaleString()} ETB
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800/90 pt-4 space-y-2 text-xs">
              <div className="flex justify-between text-gray-600 dark:text-slate-400">
                <span>{language === 'en' ? 'Items Subtotal' : 'የእቃዎች ድምር'}</span>
                <span className="font-bold text-gray-900 dark:text-slate-100">{cartSubtotal.toLocaleString()} ETB</span>
              </div>
              <div className="flex justify-between text-gray-600 dark:text-slate-400">
                <span>{selectedSubCity.nameEn} {language === 'en' ? 'Courier Dispatch' : 'ማጓጓዣ'}</span>
                <span className="font-bold text-gray-900 dark:text-slate-100">+{shippingFee} ETB</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-blue-600 font-bold">
                  <span>{language === 'en' ? 'Promo Discount' : 'ቅናሽ'}</span>
                  <span>-{discountAmount.toLocaleString()} ETB</span>
                </div>
              )}
              <div className="border-t border-slate-200 dark:border-slate-800/90 pt-3 flex justify-between text-base font-black text-gray-900 dark:text-slate-100">
                <span>{language === 'en' ? 'Final Total' : 'ጠቅላላ ክፍያ'}</span>
                <span className="text-[#0052FF]">{orderTotal.toLocaleString()} ETB</span>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full py-4 px-6 rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${!isCustomerLoggedIn
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-[#0052FF] hover:bg-blue-600 text-white'
                }`}
            >
              <Lock className="w-4 h-4" />
              <span>
                {!isCustomerLoggedIn
                  ? (language === 'en' ? 'Sign In to Complete Order' : 'ትዕዛዙን ለማጠናቀቅ መጀመሪያ ይግቡ')
                  : isSubmitting
                    ? (language === 'en' ? 'Authorizing Transaction...' : 'ክፍያው እየተረጋገጠ ነው...')
                    : (language === 'en' ? `Confirm & Place Order (${orderTotal.toLocaleString()} ETB)` : `ትዕዛዙን አረጋግጥ (${orderTotal.toLocaleString()} ብር)`)}
              </span>
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-gray-400 dark:text-slate-500">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>Kasma Escrow Protected • 100% Guaranteed</span>
            </div>
          </div>
        </div>
      </form >
    </div >
  );
};
