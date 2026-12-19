import React, { useState } from 'react';
import { Heart, Star, Eye, Flame, Tag, Zap, Sparkles, ShieldCheck } from 'lucide-react';
import { Product, Variant } from '../types';
import { LazyImage } from './LazyImage';

export interface ProductCardProps {
  product: Product;
  language: 'en' | 'am';
  isFavorite?: boolean;
  onToggleFavorite?: (productId: string, e: React.MouseEvent) => void;
  isCompared?: boolean;
  onToggleCompare?: (productId: string, e: React.MouseEvent) => void;
  onOpenProduct: (product: Product) => void;
  onQuickView?: (product: Product, e?: React.MouseEvent) => void;
  onAddToCart?: (product: Product, variant: Variant, quantity?: number) => void;
  onInstantBuy?: (product: Product, variant: Variant, quantity?: number) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;

  // Custom display overrides
  badgeText?: string;
  badgeColor?: 'indigo' | 'blue' | 'amber' | 'green' | 'red' | 'purple';
  recommendationReason?: string;
  flashDiscountPct?: number;
  flashPrice?: number;
  originalPrice?: number;
  claimedPct?: number;
  remainingQty?: number;
  isUpcoming?: boolean;

  // Custom container layout options
  className?: string;
  layout?: 'grid' | 'carousel' | 'flash';
  highlightSearchQuery?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  language,
  isFavorite = false,
  onToggleFavorite,
  isCompared = false,
  onToggleCompare,
  onOpenProduct,
  onQuickView,
  onAddToCart,
  onInstantBuy,
  showToast,
  badgeText,
  badgeColor = 'indigo',
  recommendationReason,
  flashDiscountPct,
  flashPrice,
  originalPrice: originalPriceProp,
  claimedPct,
  remainingQty,
  isUpcoming = false,
  className = '',
  layout = 'grid',
  highlightSearchQuery
}) => {
  const displayPrice = flashPrice !== undefined ? flashPrice : product.price;
  const originalPrice = originalPriceProp !== undefined ? originalPriceProp : product.price;

  // Rating info calculation - strictly authentic from real product reviews & ratings
  const reviews = product.reviews || [];
  const count = reviews.length > 0
    ? reviews.length
    : (product.reviewsCount && product.reviewsCount > 0 ? product.reviewsCount : 0);
  const avg = reviews.length > 0
    ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)
    : (product.rating && product.rating > 0 && count > 0 ? Number(product.rating).toFixed(1) : null);

  // Only show "New" badge if product was added within the last 30 days
  const NEW_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
  const createdMs = product.createdAt ? new Date(product.createdAt).getTime() : NaN;
  const isNewlyAdded = Number.isFinite(createdMs) && (Date.now() - createdMs) <= NEW_WINDOW_MS;

  const isOutOfStock = product.variants.every(v => v.onHand <= 0) || (remainingQty !== undefined && remainingQty <= 0);

  const badgeStyles: Record<string, string> = {
    indigo: 'bg-indigo-600 text-white',
    blue: 'bg-blue-600 text-white',
    amber: 'bg-amber-500 text-black',
    green: 'bg-emerald-600 text-white',
    red: 'bg-red-600 text-white',
    purple: 'bg-blue-600 text-white',
  };

  const handleCardClick = () => {
    if (flashPrice !== undefined) {
      onOpenProduct({
        ...product,
        price: flashPrice,
        nameEn: `⚡ [Flash Deal] ${product.nameEn}`,
        nameAm: `⚡ [ፈጣን ቅናሽ] ${product.nameAm}`,
      });
    } else {
      onOpenProduct(product);
    }
  };

  const handleAddToCartClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const defaultVariant = product.variants[0];
    if (defaultVariant && defaultVariant.onHand > 0 && onAddToCart) {
      const pToAdd = flashPrice !== undefined ? {
        ...product,
        price: flashPrice,
        nameEn: `⚡ [Flash Deal] ${product.nameEn}`,
        nameAm: `⚡ [ፈጣን ቅናሽ] ${product.nameAm}`,
      } : product;

      onAddToCart(pToAdd, defaultVariant, 1);
    } else {
      handleCardClick();
    }
  };

  const handleInstantBuyClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const defaultVariant = product.variants[0];
    if (defaultVariant && defaultVariant.onHand > 0) {
      const pToAdd = flashPrice !== undefined ? {
        ...product,
        price: flashPrice,
        nameEn: `⚡ [Flash Deal] ${product.nameEn}`,
        nameAm: `⚡ [ፈጣን ቅናሽ] ${product.nameAm}`,
      } : product;

      if (onInstantBuy) {
        onInstantBuy(pToAdd, defaultVariant, 1);
      } else if (onAddToCart) {
        onAddToCart(pToAdd, defaultVariant, 1);
      }
    } else {
      handleCardClick();
    }
  };

  const nameText = language === 'en' ? product.nameEn : product.nameAm;

  const renderTitle = () => {
    if (!highlightSearchQuery || !highlightSearchQuery.trim()) return nameText;
    const parts = nameText.split(new RegExp(`(${highlightSearchQuery})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === highlightSearchQuery.toLowerCase() ? (
        <mark key={i} className="bg-amber-200 dark:bg-amber-900/60 dark:text-amber-200 text-gray-900 rounded px-0.5">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  const containerLayoutClass = layout === 'carousel'
    ? 'w-[220px] xs:w-[240px] sm:w-[260px] md:w-[270px] shrink-0 snap-start'
    : 'w-full min-w-0';

  const isFlashCard = flashDiscountPct !== undefined || layout === 'flash';
  const savingsAmount = Math.max(0, originalPrice - displayPrice);

  return (
    <>
      <div
        onClick={handleCardClick}
        className={`bg-[#FFFFFF] dark:bg-[#10192D] border ${isFlashCard
          ? 'border-orange-100 dark:border-orange-900/40 hover:border-[#F97316]/50 shadow-xs hover:shadow-xl hover:-translate-y-1 rounded-2xl'
          : 'border-gray-200/80 dark:border-slate-800/90 hover:border-[#155EEF] dark:hover:border-blue-400/80 shadow-xs hover:shadow-xl hover:-translate-y-1 rounded-2xl'
          } overflow-hidden transition-all duration-300 cursor-pointer group flex flex-col justify-between relative isolate z-0 min-w-0 ${containerLayoutClass} ${className}`}
      >
        {/* Uniform 16:10 edge-to-edge image bay on neutral slate-50 / dark navy surface */}
        <div
          className="aspect-[16/10] w-full relative overflow-hidden shrink-0 bg-slate-50 dark:bg-[#16223A] rounded-t-2xl"
        >
          <LazyImage
            src={product.image}
            alt={product.nameEn}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />

          {/* Hover Quick View Overlay */}
          <div className="absolute inset-0 bg-black/25 backdrop-blur-[2px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 pointer-events-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onQuickView) {
                  onQuickView(product, e);
                } else {
                  handleCardClick();
                }
              }}
              className="px-3 py-1.5 bg-white/95 dark:bg-[#0F172A]/95 hover:bg-white dark:hover:bg-[#1E293B] text-gray-950 dark:text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#155EEF]" />
              {language === 'en' ? 'Quick View' : 'ፈጣን እይታ'}
            </button>
          </div>

          {/* Discount Badge */}
          {flashDiscountPct !== undefined ? (
            <div className="absolute top-1 left-1 xs:top-1.5 xs:left-1.5 sm:top-2 sm:left-2 bg-[#F97316] text-white font-black text-[10px] xs:text-[11px] sm:text-xs tracking-wider px-1.5 xs:px-2 py-0.5 rounded-full flex items-center justify-center shadow-md z-20 pointer-events-none">
              <span>-{flashDiscountPct}%</span>
            </div>
          ) : badgeText ? (
            <span className={`absolute top-1 left-1 xs:top-1.5 xs:left-1.5 sm:top-2 sm:left-2 ${badgeStyles[badgeColor]} text-[10px] xs:text-[11px] sm:text-xs font-bold px-1.5 xs:px-2 py-0.5 rounded-md shadow-xs z-20 pointer-events-none whitespace-nowrap`}>
              {badgeText}
            </span>
          ) : null}

          {/* Action Buttons: Ergonomic 44px+ Hit Target Wishlist Heart */}
          {onToggleFavorite && (
            <div className="absolute top-0 right-0 z-20 pointer-events-auto">
              <button
                type="button"
                title={language === 'en' ? (isFavorite ? 'Remove from Wishlist' : 'Save to Wishlist') : (isFavorite ? 'ከተወዳጆች አስወግድ' : 'ወደ ተወዳጆች አስቀምጥ')}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(product.id, e);
                }}
                className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer p-1.5 focus:outline-none"
                aria-label={language === 'en' ? (isFavorite ? 'Remove from Wishlist' : 'Save to Wishlist') : (isFavorite ? 'ከተወዳጆች አስወግድ' : 'ወደ ተወዳጆች አስቀምጥ')}
              >
                <div className={`w-8 h-8 rounded-full backdrop-blur-md transition-all shadow-xs hover:scale-105 active:scale-95 flex items-center justify-center border ${isFavorite
                  ? 'bg-white/95 dark:bg-[#0F172A]/95 text-red-500 dark:text-red-400 border-red-200 dark:border-red-800/60 shadow-sm'
                  : 'bg-white/95 dark:bg-[#0F172A]/90 hover:bg-white dark:hover:bg-[#1E293B] text-slate-600 hover:text-red-500 border-slate-200/80 dark:border-slate-700/80'
                  }`}>
                  <Heart strokeWidth={1.8} className={`w-4 h-4 transition-transform ${isFavorite ? 'fill-red-500 text-red-500 dark:fill-red-400 dark:text-red-400 scale-105' : 'text-slate-600 dark:text-slate-300'}`} />
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Card Content / Description Section: Natural, readable layout */}
        <div className="p-2 xs:p-2.5 sm:p-3.5 md:p-4 flex flex-col justify-between flex-1 min-h-0 text-left gap-1.5 sm:gap-2.5">
          <div className="space-y-1 sm:space-y-1.5">
            {/* Brand & Authentic Rating Capsule */}
            <div className="flex items-center justify-between gap-1 min-w-0">
              <div className="flex items-center gap-0.5 sm:gap-1 text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-slate-400 truncate min-w-0">
                <Tag className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-gray-400 shrink-0" />
                <span className="truncate">{product.brand}</span>
              </div>

              {/* Authentic Product-Specific Rating, Recent New Arrival (<=30d), or No Reviews */}
              {avg !== null ? (
                <div
                  title={language === 'en' ? `${avg} out of 5 stars (${count} customer reviews)` : `${avg} ከ 5 ኮከቦች (${count} የደንበኛ አስተያየቶች)`}
                  className="flex items-center gap-0.5 sm:gap-1 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-900/40 text-amber-800 dark:text-amber-300 font-bold text-[10px] sm:text-xs px-1.5 py-0.5 sm:px-2 rounded-full shrink-0 whitespace-nowrap"
                >
                  <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-amber-400 text-amber-400 shrink-0" />
                  <span className="font-bold text-amber-900 dark:text-amber-200">{avg}</span>
                  {count > 0 && (
                    <span className="text-[10px] sm:text-xs text-amber-700/90 dark:text-amber-400/90 font-medium hidden sm:inline">
                      ({count})
                    </span>
                  )}
                </div>
              ) : isNewlyAdded ? (
                <div className="flex items-center gap-0.5 sm:gap-1 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/50 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] sm:text-xs px-1.5 py-0.5 sm:px-2 rounded-full shrink-0 whitespace-nowrap">
                  <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-500 shrink-0" />
                  <span>{language === 'en' ? 'New' : 'አዲስ'}</span>
                </div>
              ) : (
                <div className="flex items-center gap-0.5 sm:gap-1 bg-slate-100 dark:bg-[#16223A] border border-slate-200/80 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 font-semibold text-[10px] sm:text-xs px-1.5 py-0.5 sm:px-2 rounded-full shrink-0 whitespace-nowrap">
                  <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                  <span>{language === 'en' ? 'No reviews' : 'ግምገማ የለም'}</span>
                </div>
              )}
            </div>

            {/* Product Title: 2-line clamp with fixed min-height for aligned card rows */}
            <h4
              title={language === 'en' ? product.nameEn : product.nameAm}
              className="font-semibold text-gray-800 dark:text-slate-100 group-hover:text-[#155EEF] dark:group-hover:text-blue-400 transition-colors leading-tight sm:leading-snug text-xs xs:text-[13px] sm:text-sm lg:text-[15px] line-clamp-2 min-h-[30px] xs:min-h-[33px] sm:min-h-[39px] lg:min-h-[42px] w-full min-w-0"
            >
              {renderTitle()}
            </h4>
          </div>

          {/* Pricing & CTA Action Section */}
          <div className="pt-1.5 sm:pt-2 border-t border-slate-200 dark:border-slate-800/90 flex flex-col gap-1.5 sm:gap-2">
            <div className="flex items-center justify-between gap-1 sm:gap-1.5">
              <div className="flex flex-col min-w-0 pr-0.5 sm:pr-1">
                {/* Price: Dominant, larger, and bolder than anything else on the card */}
                <div className="flex items-baseline gap-0.5 xs:gap-1">
                  <span className="text-sm xs:text-base sm:text-lg lg:text-xl xl:text-2xl font-black font-mono text-gray-950 dark:text-white tracking-tight whitespace-nowrap">
                    {displayPrice.toLocaleString()}
                  </span>
                  <span className="text-[11px] xs:text-[10px] sm:text-xs font-mono font-bold text-[#155EEF] dark:text-blue-400 uppercase whitespace-nowrap">
                    ETB
                  </span>
                </div>

                <div className="flex items-center gap-1 min-w-0 mt-0.5">
                  {flashDiscountPct !== undefined ? (
                    <span className="text-[10px] xs:text-[11px] sm:text-xs font-mono text-gray-400 dark:text-slate-500 line-through truncate">
                      {originalPrice.toLocaleString()} ETB
                    </span>
                  ) : remainingQty !== undefined && remainingQty <= 5 ? (
                    <span className="text-rose-500 dark:text-rose-400 font-extrabold text-[10px] xs:text-[11px] sm:text-xs flex items-center gap-0.5 truncate">
                      <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-current shrink-0" />
                      <span className="truncate">{language === 'en' ? `${remainingQty} left` : `${remainingQty} ቀርቷል`}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 sm:gap-1 text-[10px] xs:text-[11px] sm:text-xs text-emerald-600 dark:text-emerald-400 font-bold truncate">
                      <ShieldCheck className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-emerald-500 shrink-0" />
                      <span className="truncate">{language === 'en' ? 'Genuine' : 'ኦሪጅናል'}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Primary High-Contrast Buy Button */}
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleInstantBuyClick}
                className={`h-7 xs:h-7.5 sm:h-9 min-h-[28px] sm:min-h-[36px] px-1.5 xs:px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl transition-all duration-200 flex items-center justify-center gap-1 text-[10px] xs:text-[11px] sm:text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer shadow-xs active:scale-95 ${isOutOfStock
                  ? 'bg-zinc-100 dark:bg-slate-800 text-zinc-400 dark:text-slate-500 cursor-not-allowed border border-zinc-200 dark:border-slate-700'
                  : 'bg-[#155EEF] hover:bg-[#1044A5] active:scale-95 text-white shadow-xs hover:shadow-md'
                  }`}
              >
                <Zap className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-current text-white shrink-0" />
                <span className="whitespace-nowrap">
                  {isOutOfStock
                    ? (language === 'en' ? 'Sold' : 'አልቋል')
                    : (language === 'en' ? 'Buy Now' : 'ግዛ')}
                </span>
              </button>
            </div>

            {/* Flash Deals Stock Remaining Progress Bar */}
            {isFlashCard && (
              <div className="w-full pt-1">
                <div className="flex items-center justify-between text-[11px] xs:text-[10px] sm:text-xs mb-1 font-semibold gap-1 min-w-0">
                  <span className={`truncate min-w-0 flex items-center gap-0.5 ${isOutOfStock
                    ? "text-zinc-400 font-bold"
                    : remainingQty !== undefined && remainingQty <= 3
                      ? "text-rose-600 dark:text-rose-400 font-bold"
                      : "text-zinc-600 dark:text-slate-400"
                    }`}>
                    <Flame className="w-2 h-2 xs:w-2.5 xs:h-2.5 sm:w-3 sm:h-3 text-[#F97316] fill-[#F97316] shrink-0" />
                    <span className="truncate">
                      {isOutOfStock
                        ? (language === 'en' ? 'Sold Out' : 'አልቋል')
                        : remainingQty !== undefined
                          ? (language === 'en' ? `${remainingQty} left` : `${remainingQty} ቀርቷል`)
                          : (language === 'en' ? 'In Stock' : 'በክምችት ላይ')}
                    </span>
                  </span>
                  {claimedPct !== undefined && !isOutOfStock && (
                    <span className="text-[11px] xs:text-[10px] sm:text-xs text-zinc-500 dark:text-slate-400 font-mono font-medium shrink-0 whitespace-nowrap">
                      {claimedPct}% {language === 'en' ? 'sold' : 'ተሽጧል'}
                    </span>
                  )}
                </div>
                <div className="w-full bg-orange-100/70 dark:bg-slate-800 h-1 xs:h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-orange-400 to-[#F97316] h-full rounded-full transition-all duration-500"
                    style={{ width: `${isOutOfStock ? 100 : Math.min(100, Math.max(8, claimedPct || 50))}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

