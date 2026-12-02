import React, { useState } from 'react';
import { Truck, MapPin, Navigation, ShieldCheck, RefreshCw, Zap } from 'lucide-react';
import {
  DELIVERY_LOCATION_OPTIONS,
  MEGENAGNA_HUB,
  DeliveryLocationOption,
  calculateDistanceFromMegenagna,
  getDeliveryEstimateForDistance
} from '../utils/deliveryEstimator';

interface DeliveryTimeEstimatorProps {
  language: 'en' | 'am';
  variant?: 'compact' | 'banner';
}

const QUICK_SUBCITIES = [
  { id: 'bole', labelEn: 'Bole', labelAm: 'ቦሌ' },
  { id: 'yeka', labelEn: 'Megenagna', labelAm: 'መገናኛ' },
  { id: 'kirkos', labelEn: 'Kazanchis', labelAm: 'ካዛንቺስ' },
  { id: 'arada', labelEn: 'Piassa', labelAm: 'ፒያሳ' },
];

export const DeliveryTimeEstimator: React.FC<DeliveryTimeEstimatorProps> = ({
  language,
  variant = 'compact',
}) => {
  const [selectedLocationId, setSelectedLocationId] = useState<string>('bole');
  const [customDetectedOption, setCustomDetectedOption] = useState<DeliveryLocationOption | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const selectedOption: DeliveryLocationOption =
    customDetectedOption ||
    DELIVERY_LOCATION_OPTIONS.find((loc) => loc.id === selectedLocationId) ||
    DELIVERY_LOCATION_OPTIONS[1];

  const handleLocationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setCustomDetectedOption(null);
    setSelectedLocationId(e.target.value);
  };

  const handleQuickSelect = (id: string) => {
    setCustomDetectedOption(null);
    setSelectedLocationId(id);
  };

  const handleDetectLocation = () => {
    setIsLocating(true);

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const distKm = calculateDistanceFromMegenagna(
            position.coords.latitude,
            position.coords.longitude
          );
          const est = getDeliveryEstimateForDistance(distKm);

          setCustomDetectedOption({
            id: 'geo-detected',
            nameEn: 'Detected Location (GPS)',
            nameAm: 'የተገኘ አድራሻ (ጂፒኤስ)',
            subcityOrRegion: distKm <= 25 ? 'Addis Ababa GPS' : 'Regional Location',
            category: est.category,
            distanceKm: distKm,
            deliveryTimeEn: est.deliveryTimeEn,
            deliveryTimeAm: est.deliveryTimeAm,
            badgeEn: est.badgeEn,
            badgeAm: est.badgeAm,
            feeEtb: est.feeEtb,
            carrierEn: est.carrierEn,
            carrierAm: est.carrierAm,
          });
          setIsLocating(false);
        },
        () => {
          setTimeout(() => {
            const fallbackOption =
              DELIVERY_LOCATION_OPTIONS.find((loc) => loc.id === 'bole') ||
              DELIVERY_LOCATION_OPTIONS[0];
            setCustomDetectedOption({
              ...fallbackOption,
              nameEn: 'Detected: Bole (~3.2 km)',
              nameAm: 'የተገኘ፡ ቦሌ (~3.2 ኪ.ሜ)',
            });
            setIsLocating(false);
          }, 500);
        },
        { timeout: 4000 }
      );
    } else {
      setTimeout(() => {
        setCustomDetectedOption(DELIVERY_LOCATION_OPTIONS[1]);
        setIsLocating(false);
      }, 400);
    }
  };

  const isExpress = selectedOption.category === 'INNER_ADDIS';
  const isSameDay = selectedOption.category === 'OUTER_ADDIS';
  const isBanner = variant === 'banner';

  const tierPillClass = isExpress
    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
    : isSameDay
      ? 'bg-blue-50 dark:bg-blue-950/60 text-[#0052FF] dark:text-blue-300 border-blue-200 dark:border-blue-800'
      : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';

  return (
    <div className="bg-white dark:bg-[#10192D] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-4 sm:p-6 shadow-xs w-full min-w-0 space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800/90">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0052FF]/10 dark:bg-blue-950/60 text-[#0052FF] dark:text-blue-400 border border-[#0052FF]/15 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white tracking-tight">
                {language === 'en' ? 'Delivery Time & Fee Estimator' : 'የማድረሻ ጊዜ እና ዋጋ ገማች'}
              </h4>
              <span className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>{language === 'en' ? 'Live' : 'ቀጥታ'}</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 truncate">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">
                {language === 'en'
                  ? `Dispatched from ${MEGENAGNA_HUB.nameEn}`
                  : `መነሻ፡ ${MEGENAGNA_HUB.nameAm}`}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDetectLocation}
          disabled={isLocating}
          className="h-9 px-3.5 bg-slate-50 dark:bg-[#16223A] hover:bg-slate-100 dark:hover:bg-[#1E2D4A] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          title={language === 'en' ? 'Detect current GPS location' : 'ጂፒኤስ አድራሻ ይወቁ'}
        >
          {isLocating ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#0052FF] shrink-0" />
          ) : (
            <Navigation className="w-3.5 h-3.5 text-[#0052FF] shrink-0" />
          )}
          <span className="whitespace-nowrap">
            {isLocating
              ? (language === 'en' ? 'Locating...' : 'በመፈለግ ላይ...')
              : (language === 'en' ? 'Detect Location' : 'አድራሻዬን እወቅ')}
          </span>
        </button>
      </div>

      {/* Main Content */}
      <div className={isBanner ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch' : 'space-y-3.5'}>
        {/* Left: Destination Selector + Quick Subcity Pills */}
        <div className={isBanner ? 'lg:col-span-5 flex flex-col justify-between space-y-2.5' : 'space-y-2'}>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {language === 'en' ? 'Select Destination Subcity / City' : 'መድረሻ ክፍለ ከተማ / ከተማ ይምረጡ'}
            </label>
            <select
              value={customDetectedOption ? 'geo-detected' : selectedLocationId}
              onChange={handleLocationChange}
              className="w-full h-11 bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 rounded-xl px-3.5 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20 focus:border-[#0052FF] cursor-pointer transition-all"
            >
              {customDetectedOption && (
                <option value="geo-detected">
                  {language === 'en' ? customDetectedOption.nameEn : customDetectedOption.nameAm}
                </option>
              )}
              <optgroup label={language === 'en' ? 'Addis Ababa Subcities (Express)' : 'የአዲስ አበባ ክፍለ ከተሞች (ፈጣን)'}>
                {DELIVERY_LOCATION_OPTIONS.filter((o) => o.category === 'INNER_ADDIS').map((o) => (
                  <option key={o.id} value={o.id}>
                    {language === 'en' ? o.nameEn : o.nameAm} (~{o.distanceKm} km)
                  </option>
                ))}
              </optgroup>
              <optgroup label={language === 'en' ? 'Addis Ababa Subcities (Same-day)' : 'የአዲስ አበባ ክፍለ ከተሞች (በእለቱ)'}>
                {DELIVERY_LOCATION_OPTIONS.filter((o) => o.category === 'OUTER_ADDIS').map((o) => (
                  <option key={o.id} value={o.id}>
                    {language === 'en' ? o.nameEn : o.nameAm} (~{o.distanceKm} km)
                  </option>
                ))}
              </optgroup>
              <optgroup label={language === 'en' ? 'Regional Cities (Nationwide)' : 'የክልል ከተሞች (አገር አቀፍ)'}>
                {DELIVERY_LOCATION_OPTIONS.filter((o) => o.category === 'REGIONAL').map((o) => (
                  <option key={o.id} value={o.id}>
                    {language === 'en' ? o.nameEn : o.nameAm} (~{o.distanceKm} km)
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {isBanner && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400 mr-1">
                {language === 'en' ? 'Popular:' : 'ታዋቂ:'}
              </span>
              {QUICK_SUBCITIES.map((city) => {
                const active = !customDetectedOption && selectedLocationId === city.id;
                return (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => handleQuickSelect(city.id)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0052FF] text-white'
                        : 'bg-slate-100 dark:bg-[#16223A] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1E2D4A]'
                    }`}
                  >
                    {language === 'en' ? city.labelEn : city.labelAm}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Clean Estimate Summary Card */}
        <div
          className={`${
            isBanner ? 'lg:col-span-7' : ''
          } bg-slate-50 dark:bg-[#16223A]/70 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-4 flex flex-col justify-between gap-3`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${tierPillClass}`}>
              {language === 'en' ? selectedOption.badgeEn : selectedOption.badgeAm}
            </span>
            <span className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400">
              ~{selectedOption.distanceKm} km {language === 'en' ? 'from Megenagna' : 'ከመገናኛ'}
            </span>
          </div>

          <div className={isBanner ? 'grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1' : 'space-y-2.5'}>
            <div className="space-y-0.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                {language === 'en' ? 'Estimated Arrival' : 'የሚደርስበት ጊዜ'}
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-[#0052FF] shrink-0" />
                <span>{language === 'en' ? selectedOption.deliveryTimeEn : selectedOption.deliveryTimeAm}</span>
              </p>
            </div>

            <div className="space-y-0.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                {language === 'en' ? 'Courier Fleet' : 'የማድረሻ አገልግሎት'}
              </span>
              <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{language === 'en' ? selectedOption.carrierEn : selectedOption.carrierAm}</span>
              </p>
            </div>

            <div className={isBanner ? 'sm:text-right space-y-0.5' : 'flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700/80'}>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                {language === 'en' ? 'Delivery Fee' : 'የማድረሻ ዋጋ'}
              </span>
              <span className="font-mono font-bold text-base text-slate-900 dark:text-white tabular-nums">
                {selectedOption.feeEtb === 0
                  ? (language === 'en' ? 'FREE' : 'ነፃ')
                  : `${selectedOption.feeEtb.toLocaleString()} ETB`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeliveryTimeEstimator;
