import React, { useEffect, useState } from 'react';
import { Gem } from 'lucide-react';

interface ProductVisualProps {
  src: string;
  alt: string;
  sku?: string;
  className?: string;
  aspectClass?: string;
}

export const AtelierCrestSvg: React.FC<{ sku?: string; title?: string }> = ({
  sku = 'MA-1006',
  title = 'Royal Atelier',
}) => (
  <div className="relative flex h-full w-full flex-col items-center justify-center bg-[#4A1830] p-8 text-[#D8B98A]">
    <div
      className="pointer-events-none absolute inset-4 rounded-xl border border-[#D8B98A]/35"
      aria-hidden="true"
    />
    <div
      className="pointer-events-none absolute inset-5.5 rounded-lg border border-[#D8B98A]/20"
      aria-hidden="true"
    />
    <svg
      viewBox="0 0 180 140"
      className="h-28 w-36 text-[#D8B98A] transition-transform duration-500 ease-out group-hover:scale-105"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Velvet Coffret Silhouette */}
      <rect
        x="34"
        y="46"
        width="112"
        height="72"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M28 46L44 28H136L152 46H28Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <line
        x1="90"
        y1="28"
        x2="90"
        y2="118"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeDasharray="3 3"
        opacity="0.7"
      />
      {/* Brass Clasp Seal */}
      <circle
        cx="90"
        cy="60"
        r="12"
        fill="#4A1830"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M90 52L94.5 60L90 68L85.5 60L90 52Z"
        stroke="currentColor"
        strokeWidth="1.2"
        fill="#D8B98A"
        fillOpacity="0.22"
      />
      {/* Crown Flourish */}
      <path
        d="M74 22L81 14L90 21L99 14L106 22"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="60"
        y1="100"
        x2="120"
        y2="100"
        stroke="currentColor"
        strokeWidth="0.9"
        opacity="0.6"
      />
    </svg>
    <p className="mt-3 font-serif-luxury text-lg tracking-wide text-[#FFF9F1]">
      {title}
    </p>
    <p className="mt-1 font-mono text-[11px] tracking-[0.18em] text-[#D8B98A]/80">
      {sku}
    </p>
  </div>
);

export const ProductVisual: React.FC<ProductVisualProps> = ({
  src,
  alt,
  sku,
  className = '',
  aspectClass = 'aspect-[4/3]',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className={`relative w-full overflow-hidden bg-[#E8DCD1] ${aspectClass} ${className}`}>
        {!src ? (
          <AtelierCrestSvg sku={sku} title="Bespoke Gift Coffret" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F3EAE0] via-[#E8DCD1] to-[#D8C7B6] p-6 text-center text-[#4A1830]">
            <Gem className="mb-2 h-8 w-8 stroke-[1.2] text-[#4A1830]/60" />
            <span className="font-serif-luxury text-base text-[#292421]">{alt}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden bg-[#E8DCD1] ${aspectClass} ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
      />
    </div>
  );
};
