import React, { useState, useEffect, useRef } from 'react';
import { Package } from 'lucide-react';
import { Shimmer } from './Skeletons';

// Persistent client-side cache of successfully loaded image URLs to bypass loaders on revisit
const loadedImagesCache = new Set<string>();

// Guaranteed zero-network inline SVG fallback so no product card or promo banner ever renders blank
const FALLBACK_IMAGE =
  `data:image/svg+xml;utf8,` +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">` +
      `<rect width="400" height="300" fill="#f1f5f9"/>` +
      `<rect x="150" y="95" width="100" height="85" rx="14" fill="#e2e8f0" stroke="#cbd5e1" stroke-width="2"/>` +
      `<circle cx="182" cy="126" r="10" fill="#94a3b8"/>` +
      `<path d="M162 164l26-24 18 16 14-12 18 20H162z" fill="#94a3b8"/>` +
      `<text x="200" y="210" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="600" fill="#64748b">Kasma Tech</text>` +
    `</svg>`
  );

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
}

export const LazyImage: React.FC<LazyImageProps> = ({
  src,
  alt,
  className = '',
  containerClassName = '',
  ...props
}) => {
  const safeSrc = src?.trim() || FALLBACK_IMAGE;
  const [imgSrc, setImgSrc] = useState<string>(safeSrc);
  const [hasError, setHasError] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(() => loadedImagesCache.has(safeSrc) || safeSrc === FALLBACK_IMAGE);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const nextSrc = src?.trim() || FALLBACK_IMAGE;
    setImgSrc(nextSrc);
    setHasError(false);

    if (loadedImagesCache.has(nextSrc) || nextSrc === FALLBACK_IMAGE) {
      setIsLoaded(true);
      return;
    }

    // Handle images already decoded in browser cache before onLoad fires
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      loadedImagesCache.add(nextSrc);
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [src]);

  const handleLoadComplete = () => {
    loadedImagesCache.add(imgSrc);
    setIsLoaded(true);
  };

  const handleError = () => {
    if (!hasError) {
      setHasError(true);
      setImgSrc(FALLBACK_IMAGE);
      setIsLoaded(true);
    }
  };

  const hasExplicitWidth = containerClassName.includes('w-');
  const hasExplicitHeight = containerClassName.includes('h-');
  const defaultDimensions = `${hasExplicitWidth ? '' : 'w-full'} ${hasExplicitHeight ? '' : 'h-full'}`.trim();

  return (
    <div
      className={`relative overflow-hidden ${defaultDimensions} ${containerClassName}`.trim()}
    >
      {!isLoaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100 dark:bg-[#16223A]/60"
        >
          <Shimmer className="w-full h-full rounded-none" />
          <Package className="w-6 h-6 text-slate-300 dark:text-slate-500 absolute opacity-40 animate-pulse pointer-events-none" />
        </div>
      )}

      <img
        ref={imgRef}
        src={imgSrc}
        alt={alt}
        onLoad={handleLoadComplete}
        onError={handleError}
        className={`${className} ${isLoaded ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        {...props}
      />
    </div>
  );
};

// Convenient alias for semantic readability across all components
export const ShimmerImage = LazyImage;
