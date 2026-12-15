import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Product } from '../../types';
import { LazyImage } from '../LazyImage';

interface PromoBannersSectionProps {
  approvedProducts: Product[];
  language: 'en' | 'am';
  onOpenProduct: (product: Product) => void;
  setSelectedCategory: (category: string) => void;
}

export const PromoBannersSection: React.FC<PromoBannersSectionProps> = ({
  approvedProducts,
  language,
  onOpenProduct,
  setSelectedCategory
}) => {
  if (approvedProducts.length === 0) return null;

  const scrollToCatalog = () => {
    const el = document.getElementById('products-grid-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const inStockProducts = approvedProducts.filter((p) =>
    p.variants.some((v) => (v.onHand || 0) > 0)
  );
  const pool = inStockProducts.length > 0 ? inStockProducts : approvedProducts;

  // Main Spotlight: highest-rated featured product
  const mainSpotlight =
    pool.find((p) => p.featured && p.category === 'headphones') ||
    pool.find((p) => p.featured) ||
    pool[0];

  // Side Card 1: lowest-priced accessory or lowest-priced in-stock item
  const accessoriesPool = pool.filter((p) => p.category === 'accessories');
  const sideCardOne =
    [...(accessoriesPool.length > 0 ? accessoriesPool : pool)]
      .sort((a, b) => a.price - b.price)[0];

  // Side Card 2: gaming/electronics spotlight distinct from main & sideCardOne
  const gamingPool = pool.filter(
    (p) => p.category === 'gaming' || (p.id !== mainSpotlight?.id && p.id !== sideCardOne?.id)
  );
  const sideCardTwo = gamingPool[0] || pool[1] || pool[0];

  return (
    <div className="max-w-[1440px] mx-auto w-full px-4 sm:px-6 lg:px-8 mt-12 lg:mt-16 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
      {/* Large Dynamic Spotlight Banner */}
      <div
        onClick={() => mainSpotlight && onOpenProduct(mainSpotlight)}
        className="lg:col-span-7 bg-gradient-to-br from-[#0039B3] via-[#0052FF] to-[#081A4B] dark:from-[#091A3A] dark:via-[#0E295E] dark:to-[#07122B] text-white rounded-2xl sm:rounded-3xl p-5 sm:p-7 md:p-8 flex flex-row justify-between items-center overflow-hidden border border-blue-400/25 dark:border-blue-500/25 hover:border-blue-300/45 dark:hover:border-blue-400/45 transition-all min-h-[190px] sm:min-h-[220px] md:min-h-[250px] relative group cursor-pointer shadow-lg"
      >
        <div className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-blue-400/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 right-1/3 h-64 w-64 rounded-full bg-blue-500/15 blur-3xl" aria-hidden="true" />

        <div className="space-y-2.5 sm:space-y-4 z-10 text-left max-w-[58%] xs:max-w-[54%] sm:max-w-xs md:max-w-sm relative [text-shadow:0_1px_10px_rgba(0,0,0,0.7)]">
          <span className="text-xs font-bold text-amber-300 bg-black/50 border border-white/15 px-2.5 py-1 rounded-lg w-fit block shadow-sm backdrop-blur-xs">
            {mainSpotlight.brand || (language === 'en' ? 'Featured' : 'ተመራጭ')}
          </span>
          <div className="space-y-1">
            <h2 className="text-base sm:text-2xl md:text-3xl font-black font-sans text-white leading-tight drop-shadow-md line-clamp-2">
              {language === 'en' ? mainSpotlight.nameEn : (mainSpotlight.nameAm || mainSpotlight.nameEn)}
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/95 dark:text-slate-200 font-medium line-clamp-2 leading-relaxed">
              {language === 'en'
                ? `${mainSpotlight.price.toLocaleString()} ETB · Official warranty & fast delivery`
                : `${mainSpotlight.price.toLocaleString()} ብር · ኦፊሴላዊ ዋስትና እና ፈጣን ማድረሻ`}
            </p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenProduct(mainSpotlight);
            }}
            className="px-4 sm:px-5 py-2 sm:py-2.5 bg-white hover:bg-gray-100 active:scale-95 text-black font-bold text-xs sm:text-sm rounded-xl transition-all shadow-lg inline-flex items-center gap-1.5 cursor-pointer mt-1"
          >
            <span>{language === 'en' ? 'Shop Now' : 'አሁን ይግዙ'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute -right-10 top-1/2 h-[350px] w-[350px] -translate-y-1/2 rounded-full blur-3xl bg-blue-400/20" />

        <div className="absolute inset-y-0 right-0 z-0 block h-full w-[65%] sm:w-[60%] md:w-[56%] overflow-hidden pointer-events-none">
          <div
            className="absolute inset-0 [&_img]:absolute [&_img]:inset-0 [&_img]:h-full [&_img]:w-full [&_img]:max-w-none [&_img]:object-cover [&_img]:object-center"
            style={{
              WebkitMaskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.85) 30%, #000 60%)',
              maskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.85) 30%, #000 60%)'
            }}
          >
            <LazyImage
              src={mainSpotlight.image}
              alt={mainSpotlight.nameEn}
              targetWidth={760}
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
              containerClassName="h-full w-full !bg-transparent"
            />
          </div>
        </div>
      </div>

      {/* Small Dynamic Side Promo Cards */}
      <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-1 lg:grid-rows-2 gap-2 sm:gap-4 lg:gap-6">
        {sideCardOne && (
          <div
            onClick={() => onOpenProduct(sideCardOne)}
            className="bg-gray-100 dark:bg-[#10192D] rounded-xl sm:rounded-2xl p-2.5 sm:p-5 flex justify-between items-center border border-slate-200 dark:border-slate-800/90 min-h-[85px] sm:min-h-[100px] hover:border-slate-300 dark:hover:border-blue-400/70 transition-all relative group overflow-hidden cursor-pointer"
          >
            <div className="space-y-0.5 sm:space-y-1 text-left z-10 max-w-[62%] sm:max-w-[65%] min-w-0">
              <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-slate-100 line-clamp-2 leading-tight">
                {language === 'en' ? sideCardOne.nameEn : (sideCardOne.nameAm || sideCardOne.nameEn)}
              </h4>
              <p className="text-[11px] sm:text-xs text-gray-500 dark:text-slate-400 font-medium line-clamp-1">
                {language === 'en'
                  ? `Starting at ${sideCardOne.price.toLocaleString()} ETB`
                  : `ዋጋው ከ ${sideCardOne.price.toLocaleString()} ብር`}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedCategory(sideCardOne.category);
                  scrollToCatalog();
                }}
                className="text-xs font-bold text-[#0052FF] dark:text-blue-400 hover:underline block pt-0.5 sm:pt-1 cursor-pointer"
              >
                {language === 'en' ? 'Discover »' : 'ይጎብኙ »'}
              </button>
            </div>
            <div className="w-14 h-14 xs:w-16 xs:h-16 sm:w-20 sm:h-20 md:w-22 md:h-22 rounded-lg sm:rounded-xl overflow-hidden bg-white dark:bg-[#16223A] border border-gray-200/80 dark:border-slate-700/80 shadow-xs shrink-0 group-hover:scale-105 transition-transform duration-300">
              <LazyImage
                src={sideCardOne.image}
                alt={sideCardOne.nameEn}
                targetWidth={240}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}

        {sideCardTwo && (
          <div
            onClick={() => onOpenProduct(sideCardTwo)}
            className="bg-gray-100 dark:bg-[#10192D] rounded-xl sm:rounded-2xl p-2.5 sm:p-5 flex justify-between items-center border border-slate-200 dark:border-slate-800/90 min-h-[85px] sm:min-h-[100px] hover:border-slate-300 dark:hover:border-blue-400/70 transition-all relative group overflow-hidden cursor-pointer"
          >
            <div className="space-y-0.5 sm:space-y-1 text-left z-10 max-w-[62%] sm:max-w-[65%] min-w-0">
              <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-slate-100 tracking-tight line-clamp-2 leading-tight">
                {language === 'en' ? sideCardTwo.nameEn : (sideCardTwo.nameAm || sideCardTwo.nameEn)}
              </h4>
              <p className="text-xs text-gray-500 dark:text-slate-400 font-bold line-clamp-1">
                {sideCardTwo.price.toLocaleString()} {language === 'en' ? 'ETB' : 'ብር'}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedCategory(sideCardTwo.category);
                  scrollToCatalog();
                }}
                className="text-xs font-bold text-[#0052FF] dark:text-blue-400 hover:underline block pt-0.5 sm:pt-1 cursor-pointer"
              >
                {language === 'en' ? 'Discover »' : 'ይጎብኙ »'}
              </button>
            </div>
            <div className="w-14 h-14 xs:w-16 xs:h-16 sm:w-20 sm:h-20 md:w-22 md:h-22 rounded-lg sm:rounded-xl overflow-hidden bg-white dark:bg-[#16223A] border border-gray-200/80 dark:border-slate-700/80 shadow-xs shrink-0 group-hover:scale-105 transition-transform duration-300">
              <LazyImage
                src={sideCardTwo.image}
                alt={sideCardTwo.nameEn}
                targetWidth={240}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
