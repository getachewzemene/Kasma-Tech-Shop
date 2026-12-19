import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useShop } from '../../context/ShopContext';
import { renderSocialIcon, getIconBadgeBg } from '../SocialFooterSection';
import { SOCIAL_PLATFORMS_CONFIG } from '../../config/socialLinks';
import { generateWhatsAppCustomerWelcomeUrl } from '../../utils/whatsappNotifications';
import { 
  Truck, 
  Lock, 
  RotateCcw, 
  Award, 
  ShieldCheck, 
  ArrowRight, 
  Globe, 
  ChevronDown, 
  MapPin, 
  Phone, 
  Mail, 
  MessageCircle, 
  ExternalLink,
  X,
  CheckCircle2,
  Smartphone,
  Building2,
  Share2
} from 'lucide-react';

type PolicyModalType = 'privacy' | 'terms' | 'refunds' | 'faq' | 'escrow' | 'shipping' | null;

export const Footer: React.FC = () => {
  const { language, cart, showToast, setSelectedCategory } = useShop();
  const navigate = useNavigate();

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);
  const [openFooterAccordion, setOpenFooterAccordion] = useState<string | null>(null);
  const [activePolicyModal, setActivePolicyModal] = useState<PolicyModalType>(null);

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterSubscribed(true);
    showToast(
      language === 'en' 
        ? 'Thank you for subscribing to AddisBay flash deals & drops!' 
        : 'የአዲስባይ ልዩ ቅናሾች መረጃዎችን ለማግኘት ስለተመዘገቡ እናመሰግናለን!',
      'success'
    );
    setTimeout(() => {
      setNewsletterEmail('');
      setNewsletterSubscribed(false);
    }, 4000);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-white dark:bg-[#0B0F17] border-t border-slate-200/80 dark:border-slate-850 py-8 sm:py-12 px-3.5 sm:px-6 md:px-8 shrink-0 text-slate-500 dark:text-slate-400 transition-colors">
      <div className="max-w-7xl mx-auto space-y-10 sm:space-y-12">
        {/* 1. TRUST INDICATORS GUARANTEE RIBBON */}
        <div className="w-full border-b border-slate-200 dark:border-slate-800/90 pb-6 mb-8 sm:mb-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-6 bg-gray-50 dark:bg-[#10192D]/80 border border-gray-200/80 dark:border-slate-800/90 rounded-2xl lg:rounded-3xl p-4 sm:p-5 lg:p-6 shadow-2xs">
            
            <div className="flex items-center gap-3 sm:gap-3.5 p-1">
              <div className="w-10 h-10 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-xl lg:rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#0052FF] dark:text-[#F5A623] flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7" />
              </div>
              <div className="text-left leading-tight">
                <span className="font-extrabold text-xs sm:text-sm lg:text-base text-gray-900 dark:text-white block">
                  {language === 'en' ? 'Express Delivery' : 'ፈጣን ማድረሻ'}
                </span>
                <span className="text-xs sm:text-xs lg:text-[13px] text-gray-500 dark:text-slate-400 font-medium">
                  {language === 'en' ? 'Addis Ababa & Regions' : 'አዲስ አበባ እና ክልሎች'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-3.5 p-1">
              <div className="w-10 h-10 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-xl lg:rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7" />
              </div>
              <div className="text-left leading-tight">
                <span className="font-extrabold text-xs sm:text-sm lg:text-base text-gray-900 dark:text-white block">
                  {language === 'en' ? 'Escrow Protection' : 'የእምነት ዋስትና'}
                </span>
                <span className="text-xs sm:text-xs lg:text-[13px] text-gray-500 dark:text-slate-400 font-medium">
                  {language === 'en' ? 'Telebirr, CBE & Chapa' : 'ቴሌብር፣ ሲቢኢ እና ቻፓ'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-3.5 p-1">
              <div className="w-10 h-10 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-xl lg:rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7" />
              </div>
              <div className="text-left leading-tight">
                <span className="font-extrabold text-xs sm:text-sm lg:text-base text-gray-900 dark:text-white block">
                  {language === 'en' ? '7-Day Easy Returns' : 'የ7 ቀን ቀላል መመለስ'}
                </span>
                <span className="text-xs sm:text-xs lg:text-[13px] text-gray-500 dark:text-slate-400 font-medium">
                  {language === 'en' ? '100% Refund Guarantee' : '100% የገንዘብ ተመላሽ'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-3.5 p-1">
              <div className="w-10 h-10 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-xl lg:rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#0052FF] dark:text-[#F5A623] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7" />
              </div>
              <div className="text-left leading-tight">
                <span className="font-extrabold text-xs sm:text-sm lg:text-base text-gray-900 dark:text-white block">
                  {language === 'en' ? '1-Year Warranty' : 'የ1 ዓመት ዋስትና'}
                </span>
                <span className="text-xs sm:text-xs lg:text-[13px] text-gray-500 dark:text-slate-400 font-medium">
                  {language === 'en' ? 'Verified Quality Guarantee' : 'የጥራት ዋስትና የተሸፈነ'}
                </span>
              </div>
            </div>

          </div>
        </div>

        {/* 2. NEWSLETTER SUBSCRIPTION BANNER */}
        <div className="w-full border-b border-slate-200 dark:border-slate-800/90 pb-6 mb-8 sm:mb-10">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-gray-50/70 dark:bg-[#10192D]/40 p-5 sm:p-6 lg:p-7 rounded-2xl lg:rounded-3xl border border-slate-200 dark:border-slate-800/90">
            <div className="space-y-1 text-center md:text-left">
              <h3 className="text-sm sm:text-base lg:text-lg font-bold text-gray-900 dark:text-white">
                {language === 'en' ? 'SUBSCRIBE TO NEWSLETTER' : 'ለልዩ ቅናሾች ይመዝገቡ'}
              </h3>
              <p className="text-xs sm:text-sm lg:text-base text-gray-600 dark:text-slate-300 font-medium">
                {language === 'en' 
                  ? 'Get weekly flash sales, new vendor arrivals, and exclusive offers.' 
                  : 'የሳምንታዊ ልዩ ቅናሾች እና አዳዲስ መረጃዎችን ያግኙ።'}
              </p>
            </div>
            
            <form onSubmit={handleNewsletterSubmit} className="flex gap-2.5 w-full md:w-auto min-w-[280px] sm:min-w-[380px] lg:min-w-[460px]">
              <input 
                type="email" 
                placeholder={language === 'en' ? 'Enter your email' : 'ኢሜልዎን ያስገቡ'} 
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                required
                className="bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-700/80 dark:border-slate-700/80 rounded-xl sm:rounded-2xl px-4 py-2.5 text-xs sm:text-sm lg:text-[15px] w-full focus:outline-hidden focus:border-[#0052FF] text-gray-900 dark:text-slate-100 h-11 sm:h-12 shadow-2xs"
              />
              <button 
                type="submit" 
                className="bg-[#0052FF] hover:bg-blue-600 text-white text-xs sm:text-sm lg:text-[15px] font-bold px-5 sm:px-6 py-2.5 rounded-xl sm:rounded-2xl transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 shrink-0 h-11 sm:h-12 shadow-xs"
              >
                {newsletterSubscribed ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{language === 'en' ? 'Subscribed!' : 'ተመዝግበዋል!'}</span>
                  </>
                ) : (
                  <>
                    <span>{language === 'en' ? 'Subscribe' : 'ይመዝገቡ'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* 3. MOBILE VIEW (< md): Sleek Collapsible Accordions */}
        <div className="md:hidden w-full space-y-3 pb-6 border-b border-slate-200 dark:border-slate-800/90">
          
          {/* Brand Card & Language Badge */}
          <div className="bg-gray-50 dark:bg-[#10192D]/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800/90 space-y-3">
            <span className="text-base font-black text-[#0B1D33] dark:text-white block">
              ADDIS<span className="text-[#F5A623] font-black">BAY</span>
            </span>
            <p className="text-gray-600 dark:text-slate-300 font-medium text-xs sm:text-sm leading-relaxed">
              {language === 'en' 
                ? "AddisBay — Easy, Trusted Shopping. Ethiopia's modern marketplace connecting verified merchants with shoppers under escrow buyer protection."
                : 'አዲስባይ — ቀላል እና አስተማማኝ ግብይት። የተረጋገጡ ነጋዴዎችን በታማኝነት ከገዢዎች ጋር የሚያገናኝ ዘመናዊ የገበያ ቦታ።'}
            </p>
            <div className="flex items-center gap-2 text-xs text-gray-700 dark:text-slate-200 bg-white dark:bg-[#10192D] border border-gray-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2 w-fit font-bold shadow-2xs">
              <Globe className="w-4 h-4 text-[#0052FF] dark:text-[#F5A623]" />
              <span>{language === 'en' ? 'English (US)' : 'አማርኛ (ኢትዮጵያ)'}</span>
              <span className="text-gray-300 dark:text-zinc-700">|</span>
              <span className="font-mono text-xs text-gray-500">ETB (ብር)</span>
            </div>
          </div>

          {/* Accordion 1: Shop & Discover */}
          <div className="border border-gray-200 dark:border-slate-800/90 rounded-xl overflow-hidden bg-white dark:bg-[#10192D]">
            <button
              type="button"
              onClick={() => setOpenFooterAccordion(openFooterAccordion === 'shop' ? null : 'shop')}
              className="w-full flex items-center justify-between p-3.5 text-left font-bold text-xs sm:text-sm text-gray-900 dark:text-white cursor-pointer"
            >
              <span>{language === 'en' ? 'Shop & Discover' : 'ምድቦች እና ግዢ'}</span>
              <ChevronDown className={`w-4 h-4 text-[#0052FF] dark:text-[#F5A623] transition-transform duration-200 ${openFooterAccordion === 'shop' ? 'rotate-180' : ''}`} />
            </button>
            {openFooterAccordion === 'shop' && (
              <ul className="px-3.5 pb-3.5 space-y-2.5 text-xs sm:text-sm font-semibold text-gray-600 dark:text-slate-400 border-t border-gray-100 dark:border-slate-800/90/60 pt-2.5">
                <li>
                  <Link to="/" onClick={scrollToTop} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors block w-full">
                    {language === 'en' ? 'Storefront / All Products' : 'ዋናው ሱቅ / ሁሉም ምርቶች'}
                  </Link>
                </li>
                <li>
                  <button onClick={() => { navigate('/'); setTimeout(() => { const el = document.getElementById('featured-deals-section'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 100); }} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block w-full">
                    {language === 'en' ? 'Special Flash Sales' : 'ሳምንታዊ ልዩ ቅናሾች'}
                  </button>
                </li>
                <li>
                  <button onClick={() => { setSelectedCategory('all'); navigate('/'); setTimeout(() => { const el = document.getElementById('products-grid-section'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 100); }} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block w-full">
                    {language === 'en' ? 'Browse Electronics' : 'የኤሌክትሮኒክስ ምርቶች'}
                  </button>
                </li>
                <li>
                  <button onClick={() => { setSelectedCategory('gaming'); navigate('/'); setTimeout(() => { const el = document.getElementById('products-grid-section'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 100); }} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block w-full">
                    {language === 'en' ? 'Gaming & Consoles' : 'የቪዲዮ ጌም ኮንሶሎች'}
                  </button>
                </li>
              </ul>
            )}
          </div>

          {/* Accordion 2: Policies & Support */}
          <div className="border border-gray-200 dark:border-slate-800/90 rounded-xl overflow-hidden bg-white dark:bg-[#10192D]">
            <button
              type="button"
              onClick={() => setOpenFooterAccordion(openFooterAccordion === 'policies' ? null : 'policies')}
              className="w-full flex items-center justify-between p-3.5 text-left font-bold text-xs sm:text-sm text-gray-900 dark:text-white cursor-pointer"
            >
              <span>{language === 'en' ? 'Policies & Support' : 'ፖሊሲዎች እና ህጎች'}</span>
              <ChevronDown className={`w-4 h-4 text-[#0052FF] dark:text-[#F5A623] transition-transform duration-200 ${openFooterAccordion === 'policies' ? 'rotate-180' : ''}`} />
            </button>
            {openFooterAccordion === 'policies' && (
              <ul className="px-3.5 pb-3.5 space-y-2.5 text-xs sm:text-sm font-semibold text-gray-600 dark:text-slate-400 border-t border-gray-100 dark:border-slate-800/90/60 pt-2.5">
                <li>
                  <button onClick={() => setActivePolicyModal('privacy')} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block w-full">
                    {language === 'en' ? 'Privacy Policy' : 'የግላዊነት ፖሊሲ'}
                  </button>
                </li>
                <li>
                  <button onClick={() => setActivePolicyModal('terms')} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block w-full">
                    {language === 'en' ? 'Terms of Service' : 'የአገልግሎት ውሎች'}
                  </button>
                </li>
                <li>
                  <button onClick={() => setActivePolicyModal('refunds')} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block w-full">
                    {language === 'en' ? 'Returns & Refunds' : 'የምርት መልስ እና ተመላሽ'}
                  </button>
                </li>
                <li>
                  <button onClick={() => setActivePolicyModal('faq')} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block w-full">
                    {language === 'en' ? 'Help Center & FAQ' : 'የእርዳታ ማዕከል እና ጥያቄዎች'}
                  </button>
                </li>
              </ul>
            )}
          </div>

          {/* Accordion 3: Kasma Business */}
          <div className="border border-gray-200 dark:border-slate-800/90 rounded-xl overflow-hidden bg-white dark:bg-[#10192D]">
            <button
              type="button"
              onClick={() => setOpenFooterAccordion(openFooterAccordion === 'business' ? null : 'business')}
              className="w-full flex items-center justify-between p-3.5 text-left font-bold text-xs sm:text-sm text-gray-900 dark:text-white cursor-pointer"
            >
              <span>{language === 'en' ? 'AddisBay Business' : 'አዲስባይ ለንግድ አጋሮች'}</span>
              <ChevronDown className={`w-4 h-4 text-[#0052FF] dark:text-[#F5A623] transition-transform duration-200 ${openFooterAccordion === 'business' ? 'rotate-180' : ''}`} />
            </button>
            {openFooterAccordion === 'business' && (
              <ul className="px-3.5 pb-3.5 space-y-2.5 text-xs sm:text-sm font-semibold text-gray-600 dark:text-slate-400 border-t border-gray-100 dark:border-slate-800/90/60 pt-2.5">
                <li>
                  <Link to="/merchant" className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors block w-full">
                    {language === 'en' ? 'Sell on AddisBay' : 'ምርትዎን በአዲስባይ ላይ ይሽጡ'}
                  </Link>
                </li>
                <li>
                  <Link to="/merchant" className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors block w-full">
                    {language === 'en' ? 'Merchant Portal' : 'የነጋዴዎች መግቢያ'}
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors block w-full">
                    {language === 'en' ? 'Admin Governance' : 'የአስተዳዳሪ ክፍል'}
                  </Link>
                </li>
                <li>
                  <Link to="/courier" className="hover:text-[#0052FF] dark:text-[#F5A623] text-amber-600 dark:text-amber-400 font-extrabold transition-colors block w-full">
                    {language === 'en' ? 'Addis Courier Portal (🛵)' : 'የአዲስ አበባ አሽከርካሪዎች (🛵)'}
                  </Link>
                </li>
              </ul>
            )}
          </div>

          {/* Accordion 4: Customer Support */}
          <div className="border border-gray-200 dark:border-slate-800/90 rounded-xl overflow-hidden bg-white dark:bg-[#10192D] p-4 space-y-3 text-xs sm:text-sm">
            <h4 className="font-bold text-gray-950 dark:text-white text-xs sm:text-sm">
              {language === 'en' ? 'Customer Support' : 'የደንበኞች አገልግሎት'}
            </h4>
            <div className="space-y-2.5 text-gray-600 dark:text-slate-300 font-semibold">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#0052FF] dark:text-[#F5A623] shrink-0 mt-0.5" />
                <span>Bole Sub-City, Addis Ababa, Ethiopia</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#0052FF] dark:text-[#F5A623] shrink-0" />
                <a href="tel:+251942006699" className="hover:underline">+251 942 006 699</a>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#0052FF] dark:text-[#F5A623] shrink-0" />
                <a href="mailto:kasmatechnologies2@gmail.com" className="hover:underline">kasmatechnologies2@gmail.com</a>
              </div>
              <div className="pt-2">
                <a
                  href={generateWhatsAppCustomerWelcomeUrl(cart, language)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-black text-xs sm:text-sm py-2.5 px-4 rounded-xl shadow-2xs hover:shadow-xs transition-all cursor-pointer w-full"
                >
                  <MessageCircle className="w-4.5 h-4.5 text-white fill-current shrink-0" />
                  <span>{language === 'en' ? 'Chat on WhatsApp' : 'በዋትስአፕ ያወሩን'}</span>
                </a>
              </div>
            </div>
          </div>

        </div>

        {/* 4. DESKTOP VIEW (>= md): Balanced 4-Column Grid (No cramped 5-column layout) */}
        <div className="hidden md:grid w-full grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10 text-xs sm:text-sm lg:text-[14px] leading-relaxed items-start pb-10 border-b border-slate-200 dark:border-slate-800/90">
          
          {/* Column 1: AddisBay Identity, Location & Language */}
          <div className="space-y-4 text-left">
            <div className="space-y-2">
              <span className="text-base sm:text-lg font-black text-[#0B1D33] dark:text-white block">
                ADDIS<span className="text-[#F5A623] font-black">BAY</span>
              </span>
              <p className="text-gray-600 dark:text-slate-400 leading-relaxed font-medium text-xs sm:text-sm">
                {language === 'en' 
                  ? "AddisBay — Easy, Trusted Shopping. Ethiopia's modern marketplace connecting verified merchants with shoppers under escrow buyer protection."
                  : 'አዲስባይ — ቀላል እና አስተማማኝ ግብይት። የተረጋገጡ ነጋዴዎችን በታማኝነት ከገዢዎች ጋር የሚያገናኝ ዘመናዊ የገበያ ቦታ።'}
              </p>
            </div>

            {/* Direct Contact Points */}
            <div className="space-y-2 text-xs sm:text-sm text-gray-600 dark:text-slate-300 font-semibold pt-1">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#0052FF] dark:text-[#F5A623] shrink-0 mt-0.5" />
                <span>Bole Sub-City, Addis Ababa, Ethiopia</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#0052FF] dark:text-[#F5A623] shrink-0" />
                <a href="tel:+251942006699" className="hover:underline hover:text-[#0052FF] dark:text-[#F5A623] transition-colors">+251 942 006 699</a>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#0052FF] dark:text-[#F5A623] shrink-0" />
                <a href="mailto:kasmatechnologies2@gmail.com" className="hover:underline hover:text-[#0052FF] dark:text-[#F5A623] transition-colors">kasmatechnologies2@gmail.com</a>
              </div>
            </div>

            {/* Language and Region Badge */}
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-gray-700 dark:text-slate-300 bg-gray-50 dark:bg-[#10192D] border border-gray-200 dark:border-slate-800/90 rounded-xl px-3.5 py-2 w-fit font-bold shadow-2xs">
              <Globe className="w-4 h-4 text-[#0052FF] dark:text-[#F5A623]" />
              <span>{language === 'en' ? 'English (US)' : 'አማርኛ (ኢትዮጵያ)'}</span>
              <span className="text-gray-300 dark:text-zinc-700">|</span>
              <span className="font-mono text-xs text-gray-500 dark:text-slate-400">ETB (ብር)</span>
            </div>
          </div>

          {/* Column 2: Shop & Discover */}
          <div className="space-y-4 text-left">
            <h4 className="font-black text-gray-950 dark:text-white uppercase tracking-wider text-xs sm:text-sm lg:text-[14px]">
              {language === 'en' ? 'SHOP & DISCOVER' : 'ምድቦች እና ግዢ'}
            </h4>
            <ul className="space-y-3 text-gray-600 dark:text-slate-300 font-semibold text-xs sm:text-sm">
              <li>
                <Link to="/" onClick={scrollToTop} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block">
                  {language === 'en' ? 'Storefront / All Products' : 'ዋናው ሱቅ / ሁሉም ምርቶች'}
                </Link>
              </li>
              <li>
                <button 
                  onClick={() => {
                    navigate('/');
                    setTimeout(() => {
                      const el = document.getElementById('featured-deals-section');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }, 100);
                  }} 
                  className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block"
                >
                  {language === 'en' ? 'Special Flash Sales' : 'ሳምንታዊ ልዩ ቅናሾች'}
                </button>
              </li>
              <li>
                <button 
                  onClick={() => {
                    setSelectedCategory('all');
                    navigate('/');
                    setTimeout(() => {
                      const el = document.getElementById('products-grid-section');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }, 100);
                  }} 
                  className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block"
                >
                  {language === 'en' ? 'Browse Electronics' : 'የኤሌክትሮኒክስ ምርቶች'}
                </button>
              </li>
              <li>
                <button 
                  onClick={() => {
                    setSelectedCategory('gaming');
                    navigate('/');
                    setTimeout(() => {
                      const el = document.getElementById('products-grid-section');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }, 100);
                  }} 
                  className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block"
                >
                  {language === 'en' ? 'Gaming & Consoles' : 'የቪዲዮ ጌም ኮንሶሎች'}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Customer Care & Policies */}
          <div className="space-y-4 text-left">
            <h4 className="font-black text-gray-950 dark:text-white uppercase tracking-wider text-xs sm:text-sm lg:text-[14px]">
              {language === 'en' ? 'POLICIES & SUPPORT' : 'ፖሊሲዎች እና ድጋፍ'}
            </h4>
            <ul className="space-y-3 text-gray-600 dark:text-slate-300 font-semibold text-xs sm:text-sm">
              <li>
                <button 
                  onClick={() => setActivePolicyModal('faq')} 
                  className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block"
                >
                  <span>{language === 'en' ? 'Help Center & FAQ' : 'የእርዳታ ማዕከል እና ጥያቄዎች'}</span>
                </button>
              </li>
              <li>
                <button 
                  onClick={() => setActivePolicyModal('refunds')} 
                  className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block"
                >
                  <span>{language === 'en' ? '7-Day Returns & Refunds' : 'የምርት መልስ እና ተመላሽ'}</span>
                </button>
              </li>
              <li>
                <button 
                  onClick={() => setActivePolicyModal('terms')} 
                  className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block"
                >
                  <span>{language === 'en' ? 'Terms of Service' : 'የአገልግሎት ውሎች'}</span>
                </button>
              </li>
              <li>
                <button 
                  onClick={() => setActivePolicyModal('privacy')} 
                  className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer text-left block"
                >
                  <span>{language === 'en' ? 'Privacy & Data Policy' : 'የግላዊነት ፖሊሲ'}</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Kasma Business & Support Desk */}
          <div className="space-y-4 text-left">
            <h4 className="font-black text-gray-950 dark:text-white uppercase tracking-wider text-xs sm:text-sm lg:text-[14px]">
              {language === 'en' ? 'MERCHANT & PARTNERS' : 'ንግድ እና አጋሮች'}
            </h4>
            <ul className="space-y-3 text-gray-600 dark:text-slate-300 font-semibold text-xs sm:text-sm">
              <li>
                <Link to="/merchant" className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors block">
                  {language === 'en' ? 'Sell on AddisBay' : 'ምርትዎን በአዲስባይ ላይ ይሽጡ'}
                </Link>
              </li>
              <li>
                <Link to="/merchant" className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors block">
                  {language === 'en' ? 'Merchant Portal' : 'የነጋዴዎች መግቢያ'}
                </Link>
              </li>
              <li>
                <Link to="/courier" className="hover:text-[#0052FF] dark:text-[#F5A623] text-amber-600 dark:text-amber-400 font-bold transition-colors block">
                  {language === 'en' ? 'Addis Courier Portal (🛵)' : 'የአዲስ አበባ አሽከርካሪዎች (🛵)'}
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors block">
                  {language === 'en' ? 'Admin Governance' : 'የአስተዳዳሪ ክፍል'}
                </Link>
              </li>
              <li className="pt-1">
                <a
                  href={generateWhatsAppCustomerWelcomeUrl(cart, language)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-black text-xs sm:text-sm py-2 px-3.5 rounded-xl shadow-2xs hover:shadow-xs transition-all cursor-pointer w-full"
                >
                  <MessageCircle className="w-4 h-4 text-white fill-current shrink-0" />
                  <span>{language === 'en' ? 'Chat on WhatsApp' : 'በዋትስአፕ ያወሩን'}</span>
                </a>
              </li>
            </ul>
          </div>

        </div>

        {/* 5. MERGED SOCIAL & SECURE PAYMENTS GRID (2 BALANCED CARDS: 2x2 ESCROW & 3x2 SOCIAL) */}
        <div className="w-full pt-6 sm:pt-8 grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-stretch">
          
          {/* Card 1: Secured Escrow Payments (2x2 Balanced Grid) */}
          <div className="bg-gray-50/70 dark:bg-[#10192D]/50 border border-gray-200/80 dark:border-slate-800/90 rounded-2xl sm:rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200/70 dark:border-slate-800/90">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
                <ShieldCheck className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{language === 'en' ? 'Secured Escrow Payments' : 'የተረጋገጡ የክፍያ ዋስትና መንገዶች'}</span>
              </div>
              <span className="text-[10px] sm:text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-300/40 dark:border-emerald-800/40 shrink-0">
                100% Escrow
              </span>
            </div>
            
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-3.5">
              {/* Telebirr */}
              <div className="flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-white dark:bg-[#10192D]/90 border border-blue-200/80 dark:border-blue-900/40 hover:border-blue-500/50 shadow-2xs hover:shadow-xs transition-all group min-h-[54px] sm:min-h-[58px]">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0052FF] text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                  <Smartphone className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                </div>
                <div className="min-w-0 text-left">
                  <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-white leading-tight block whitespace-nowrap">
                    telebirr
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-blue-600 dark:text-blue-400 leading-tight block whitespace-nowrap">
                    SuperApp Pay
                  </span>
                </div>
              </div>

              {/* CBE Birr */}
              <div className="flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-white dark:bg-[#10192D]/90 border border-gray-200/80 dark:border-slate-800/90 hover:border-[#0052FF]/50 shadow-2xs hover:shadow-xs transition-all group min-h-[54px] sm:min-h-[58px]">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0052FF] text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                  <Building2 className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                </div>
                <div className="min-w-0 text-left">
                  <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-white leading-tight block whitespace-nowrap">
                    CBE Birr
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 leading-tight block whitespace-nowrap">
                    Bank Escrow
                  </span>
                </div>
              </div>

              {/* Chapa */}
              <div className="flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-white dark:bg-[#10192D]/90 border border-gray-200/80 dark:border-slate-800/90 hover:border-[#0052FF]/50 shadow-2xs hover:shadow-xs transition-all group min-h-[54px] sm:min-h-[58px]">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0052FF] text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                </div>
                <div className="min-w-0 text-left">
                  <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-white leading-tight block whitespace-nowrap">
                    Chapa
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 leading-tight block whitespace-nowrap">
                    Cards & Wallets
                  </span>
                </div>
              </div>

              {/* Awash Bank */}
              <div className="flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-white dark:bg-[#10192D]/90 border border-gray-200/80 dark:border-slate-800/90 hover:border-[#0052FF]/50 shadow-2xs hover:shadow-xs transition-all group min-h-[54px] sm:min-h-[58px]">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0052FF] text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                  <Lock className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                </div>
                <div className="min-w-0 text-left">
                  <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-white leading-tight block whitespace-nowrap">
                    Awash Trust
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 leading-tight block whitespace-nowrap">
                    Direct Custody
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Official Social Channels (3x2 Balanced Grid) */}
          <div className="bg-gray-50/70 dark:bg-[#10192D]/50 border border-gray-200/80 dark:border-slate-800/90 rounded-2xl sm:rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200/70 dark:border-slate-800/90">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
                <Share2 className="w-4 h-4 text-[#0052FF] dark:text-[#F5A623] shrink-0" />
                <span>{language === 'en' ? 'Official Channels' : 'ይከተሉን / ማህበራዊ ሚዲያ'}</span>
              </div>
              <span className="text-[10px] sm:text-xs font-mono font-bold text-blue-700 dark:text-blue-400 bg-blue-100/70 dark:bg-blue-950/60 px-2.5 py-0.5 rounded-full border border-blue-300/40 dark:border-blue-800/40 shrink-0">
                {SOCIAL_PLATFORMS_CONFIG.length} Channels
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-2.5 pt-3.5">
              {SOCIAL_PLATFORMS_CONFIG.map((platform) => {
                const currentLang = language === 'am' ? 'am' : 'en';
                const destinationUrl = platform.id === 'whatsapp'
                  ? generateWhatsAppCustomerWelcomeUrl(cart, currentLang)
                  : platform.url;
                const cleanName = platform.name.replace(' Care', '');

                return (
                  <a
                    key={platform.id}
                    href={destinationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${cleanName} channel`}
                    className="group flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-white dark:bg-[#10192D]/90 border border-gray-200/80 dark:border-slate-800/90 hover:border-[#0052FF]/50 text-gray-800 dark:text-slate-200 transition-all duration-200 cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 text-center sm:text-left min-h-[54px] sm:min-h-[58px]"
                  >
                    <div
                      className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl ${getIconBadgeBg(platform)} flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform`}
                      style={platform.brandColor !== 'gradient' && platform.brandColor !== '#000000' ? { backgroundColor: platform.brandColor } : {}}
                    >
                      {renderSocialIcon(platform.iconKey, "w-3.5 h-3.5 text-white")}
                    </div>
                    <span className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white whitespace-nowrap group-hover:text-[#0052FF] dark:text-[#F5A623] dark:group-hover:text-blue-400 transition-colors">
                      {cleanName}
                    </span>
                  </a>
                );
              })}
            </div>
          </div>

        </div>

        {/* 6. BOTTOM LEGAL & COPYRIGHT BAR */}
        <div className="w-full pt-6 border-t border-slate-200 dark:border-slate-800/90 flex flex-col md:flex-row justify-between items-center gap-4 text-xs sm:text-sm text-gray-500 dark:text-slate-400 font-semibold px-1 sm:px-2">
          
          {/* Quick Legal Links */}
          <div className="flex items-center gap-3 sm:gap-4 flex-wrap justify-center">
            <button onClick={() => setActivePolicyModal('privacy')} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer whitespace-nowrap">
              {language === 'en' ? 'Privacy Policy' : 'የግላዊነት ፖሊሲ'}
            </button>
            <span>•</span>
            <button onClick={() => setActivePolicyModal('terms')} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer whitespace-nowrap">
              {language === 'en' ? 'Terms of Service' : 'የአገልግሎት ውሎች'}
            </button>
            <span>•</span>
            <button onClick={() => setActivePolicyModal('refunds')} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer whitespace-nowrap">
              {language === 'en' ? 'Returns & Refunds' : 'የተመላሽ ፖሊሲ'}
            </button>
            <span>•</span>
            <button onClick={() => setActivePolicyModal('faq')} className="hover:text-[#0052FF] dark:text-[#F5A623] transition-colors cursor-pointer whitespace-nowrap">
              {language === 'en' ? 'Help Center & FAQ' : 'ጥያቄዎች'}
            </button>
          </div>

          {/* Copyright */}
          <div className="text-xs sm:text-[13px] text-gray-500 dark:text-slate-400 tracking-wide text-center md:text-right whitespace-nowrap">
            {language === 'en'
              ? `© ${new Date().getFullYear()} ADDISBAY — EASY, TRUSTED SHOPPING. ALL RIGHTS RESERVED.`
              : `© ${new Date().getFullYear()} አዲስባይ — ቀላል እና አስተማማኝ ግብይት። መብቱ በህግ የተጠበቀ ነው።`}
          </div>

        </div>

      </div>

      {/* 7. POLICY MODAL DIALOGS */}
      {activePolicyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#10192D] border border-gray-200 dark:border-slate-800/90 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative text-left max-h-[85vh] overflow-y-auto space-y-4">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800/90">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                {activePolicyModal === 'privacy' && (language === 'en' ? 'Privacy Policy' : 'የግላዊነት ፖሊሲ')}
                {activePolicyModal === 'terms' && (language === 'en' ? 'Terms of Service' : 'የአገልግሎት ውሎች')}
                {activePolicyModal === 'refunds' && (language === 'en' ? 'Returns & Refunds' : 'የምርት መልስ እና ተመላሽ')}
                {activePolicyModal === 'faq' && (language === 'en' ? 'Help Center & Frequently Asked Questions' : 'የእርዳታ ማዕከል እና ተደጋጋሚ ጥያቄዎች')}
                {activePolicyModal === 'escrow' && (language === 'en' ? 'Verified Escrow Guarantee' : 'የተረጋገጠ የክፍያ ዋስትና')}
                {activePolicyModal === 'shipping' && (language === 'en' ? 'Express Delivery Guidelines' : 'የፈጣን ማጓጓዣ መመሪያዎች')}
              </h3>
              <button 
                onClick={() => setActivePolicyModal(null)}
                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-[#16223A] hover:bg-gray-200 dark:hover:bg-[#1E2D4A] flex items-center justify-center text-gray-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-gray-600 dark:text-slate-300 space-y-3 leading-relaxed">
              {activePolicyModal === 'privacy' && (
                <>
                  <p>
                    AddisBay places paramount emphasis on securing personal identification and transaction records for all Ethiopian users.
                  </p>
                  <p>
                    <strong>Data Encryption:</strong> All phone numbers, delivery addresses, and payment tokens are encrypted using AES-256 protocols.
                  </p>
                  <p>
                    <strong>No Third-Party Sharing:</strong> We do not sell or rent consumer data to external advertising networks. Merchant partners receive delivery coordinates only upon confirmed purchase.
                  </p>
                </>
              )}

              {activePolicyModal === 'terms' && (
                <>
                  <p>
                    By placing an order or registering a vendor store on AddisBay, you agree to our localized escrow commerce terms:
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-xs">
                    <li>All electronics products must be factory sealed and genuine.</li>
                    <li>Payments are routed via Chapa / Telebirr bank escrow custody until item handover.</li>
                    <li>Merchants must maintain stock accuracy and dispatch orders within 2 hours of customer placement.</li>
                  </ul>
                </>
              )}

              {activePolicyModal === 'refunds' && (
                <>
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-200 text-xs">
                    🛡️ <strong>7-Day Risk-Free Return Guarantee:</strong> If a sealed electronics item has hardware defects or does not match specifications, customers are eligible for a 100% money-back refund.
                  </div>
                  <p>
                    To request a return, contact our support team at <strong>+251 942 006 699</strong> or via WhatsApp. The item must be in original condition with box serials matching invoice data.
                  </p>
                </>
              )}

              {activePolicyModal === 'faq' && (
                <div className="space-y-2.5">
                  <div className="p-3 bg-gray-50 dark:bg-[#16223A]/50 rounded-xl space-y-1">
                    <h5 className="font-bold text-gray-900 dark:text-white">Q: What payment methods are supported?</h5>
                    <p className="text-gray-500 dark:text-slate-400">Telebirr, CBE Birr, Chapa (Mastercard / Visa), and Cash on Delivery with Escrow OTP.</p>
                  </div>
                  <div className="p-3 bg-gray-50 dark:bg-[#16223A]/50 rounded-xl space-y-1">
                    <h5 className="font-bold text-gray-900 dark:text-white">Q: How fast is Addis Ababa delivery?</h5>
                    <p className="text-gray-500 dark:text-slate-400">Orders across all 11 sub-cities are dispatched via express couriers and arrive in 2 to 4 hours.</p>
                  </div>
                  <div className="p-3 bg-gray-50 dark:bg-[#16223A]/50 rounded-xl space-y-1">
                    <h5 className="font-bold text-gray-900 dark:text-white">Q: How can merchants register?</h5>
                    <p className="text-gray-500 dark:text-slate-400">Visit the Merchant Portal link in the footer to register your store and upload your inventory.</p>
                  </div>
                </div>
              )}

              {activePolicyModal === 'escrow' && (
                <div className="space-y-3">
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-xl text-emerald-800 dark:text-emerald-300">
                    <strong>100% Escrow Protection:</strong> Funds remain securely vaulted until you receive and verify the device at your doorstep.
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800/90 flex justify-end">
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                className="px-4 py-2 bg-[#0052FF] hover:bg-blue-600 text-white font-bold text-xs rounded-xl cursor-pointer"
              >
                {language === 'en' ? 'Close' : 'ዝጋ'}
              </button>
            </div>

          </div>
        </div>
      )}

    </footer>
  );
};
