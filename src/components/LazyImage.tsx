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
  /** Target width in px for CDN image resizing (default 520px for product cards). */
  targetWidth?: number;
}

/**
 * Rewrites supported CDN URLs (Unsplash/Imgix & Cloudinary) to serve compressed
 * WebP/AVIF at responsive card widths instead of full-resolution originals.
 */
function buildOptimizedImageUrl(rawUrl: string, width: number): string {
  if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:') || rawUrl.startsWith('/')) {
    return rawUrl;
  }

  try {
    const parsed = new URL(rawUrl);

    if (parsed.hostname.includes('images.unsplash.com')) {
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('fit', parsed.searchParams.get('fit') || 'crop');
      parsed.searchParams.set('w', String(width));
      parsed.searchParams.set('q', '75');
      return parsed.toString();
    }

    if (parsed.hostname.includes('res.cloudinary.com') && parsed.pathname.includes('/image/upload/')) {
      if (!parsed.pathname.includes('/f_auto') && !parsed.pathname.includes('/w_')) {
        parsed.pathname = parsed.pathname.replace(
          '/image/upload/',
          `/image/upload/f_auto,q_auto,w_${width},c_limit/`
        );
      }
      return parsed.toString();
    }
  } catch {
    return rawUrl;
  }

  return rawUrl;
}

function buildResponsiveSrcSet(rawUrl: string, baseWidth: number): string | undefined {
  if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:') || rawUrl.startsWith('/')) {
    return undefined;
  }
  if (!rawUrl.includes('images.unsplash.com') && !rawUrl.includes('res.cloudinary.com')) {
    return undefined;
  }
  const widths = Array.from(new Set([Math.min(360, baseWidth), baseWidth, Math.round(baseWidth * 1.4)]));
  return widths.map((w) => `${buildOptimizedImageUrl(rawUrl, w)} ${w}w`).join(', ');
}

export const LazyImage: React.FC<LazyImageProps> = ({
  src,
  alt,
  className = '',
  containerClassName = '',
  targetWidth = 520,
  srcSet,
  sizes,
  ...props
}) => {
  const rawSafeSrc = src?.trim() || FALLBACK_IMAGE;
  const optimizedSrc = rawSafeSrc === FALLBACK_IMAGE ? FALLBACK_IMAGE : buildOptimizedImageUrl(rawSafeSrc, targetWidth);
  const resolvedSrcSet = srcSet ?? (rawSafeSrc === FALLBACK_IMAGE ? undefined : buildResponsiveSrcSet(rawSafeSrc, targetWidth));
  const resolvedSizes = sizes ?? (resolvedSrcSet ? '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw' : undefined);

  const [imgSrc, setImgSrc] = useState<string>(optimizedSrc);
  const [hasError, setHasError] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(() => loadedImagesCache.has(optimizedSrc) || optimizedSrc === FALLBACK_IMAGE);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const nextRaw = src?.trim() || FALLBACK_IMAGE;
    const nextSrc = nextRaw === FALLBACK_IMAGE ? FALLBACK_IMAGE : buildOptimizedImageUrl(nextRaw, targetWidth);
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
  }, [src, targetWidth]);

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
        srcSet={hasError ? undefined : resolvedSrcSet}
        sizes={hasError ? undefined : resolvedSizes}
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
