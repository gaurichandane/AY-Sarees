import React from 'react';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import {
  formatPrice,
  getDiscountPercent,
  type Product,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onSelect: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted,
  onSelect,
  onToggleWishlist,
  onQuickAdd,
}) => {
  const discount = getDiscountPercent(product.originalPriceCents, product.priceCents);
  const rating = (product.ratingTenths / 10).toFixed(1);
  const outOfStock = product.stock <= 0;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-[#D8B98A] hover:shadow-[0_18px_36px_-18px_rgba(74,24,48,0.22)] sm:rounded-2xl">
      {/* Clickable product image surface */}
      <div className="relative overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(product)}
          aria-label={`View details for ${product.name}`}
          className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#4A1830]"
        >
          <ProductVisual
            src={product.imageUrl}
            alt={product.name}
            sku={product.sku}
            className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
          />
        </button>

        {/* Quiet wishlist action */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product);
          }}
          aria-label={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Add ${product.name} to wishlist`
          }
          className="absolute right-2 top-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FFF9F1]/90 text-[#4A1830] shadow-sm backdrop-blur-sm transition-all duration-200 hover:scale-105 hover:bg-[#FFF9F1] focus-visible:outline-2 focus-visible:outline-[#4A1830] sm:right-3 sm:top-3 sm:h-10 sm:w-10"
        >
          <Heart
            className={`h-3.5 w-3.5 stroke-[1.7] transition-colors sm:h-4 sm:w-4 ${
              isWishlisted ? 'fill-[#4A1830] text-[#4A1830]' : 'text-[#292421]'
            }`}
          />
        </button>
      </div>

      {/* Card body with consistent baseline alignment */}
      <div className="flex flex-1 flex-col p-3 sm:p-5">
        {/* Clean unboxed metadata row */}
        <div className="flex items-center justify-between gap-1.5 text-[10px] text-[#5C524B] sm:gap-2 sm:text-xs">
          <div className="flex min-w-0 items-center gap-1.5 truncate">
            <span className="truncate">{product.category}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden shrink-0 font-mono text-[11px] sm:inline">{product.sku}</span>
          </div>
          <div className="flex shrink-0 items-center gap-0.5 tabular-nums text-[#292421] sm:gap-1">
            <Star className="h-3 w-3 fill-[#D8B98A] text-[#D8B98A] sm:h-3.5 sm:w-3.5" />
            <span className="font-medium">{rating}</span>
          </div>
        </div>

        {/* Clickable product title */}
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-1.5 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[#4A1830] sm:mt-2"
        >
          <h3 className="line-clamp-2 font-serif-luxury text-sm font-semibold leading-snug text-[#292421] transition-colors group-hover:text-[#4A1830] sm:line-clamp-none sm:text-xl">
            {product.name}
          </h3>
        </button>

        {/* Quiet stock & collection text line */}
        <p className="mt-1 truncate text-[10px] text-[#5C524B] sm:mt-1.5 sm:text-xs">
          {outOfStock ? (
            <span className="font-medium text-[#7A2030]">Sold out</span>
          ) : product.stock <= 6 ? (
            <span>Limited · {product.stock} left</span>
          ) : (
            <span>{product.isNewArrival ? 'New arrival' : product.isBestSeller ? 'Best seller' : 'Signature piece'}</span>
          )}
        </p>

        {/* Price baseline and action */}
        <div className="mt-auto pt-3 sm:pt-5">
          <div className="flex flex-col gap-2.5 border-t border-[#E8DCD1]/80 pt-2.5 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:pt-4">
            <div className="flex flex-col">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 tabular-nums sm:gap-2">
                <span className="text-sm font-semibold text-[#292421] sm:text-base">
                  {formatPrice(product.priceCents)}
                </span>
                {discount > 0 && (
                  <span className="text-[10px] text-[#5C524B] line-through sm:text-xs">
                    {formatPrice(product.originalPriceCents)}
                  </span>
                )}
              </div>
              {discount > 0 && (
                <span className="text-[10px] font-medium text-[#4A1830] sm:text-[11px]">
                  Save {discount}%
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={(e) => {
                e.stopPropagation();
                onQuickAdd(product);
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-[#4A1830]/20 bg-[#FFF9F1] px-3 py-1.5 text-[11px] font-semibold text-[#4A1830] transition-colors hover:border-[#4A1830] hover:bg-[#4A1830] hover:text-[#FFF9F1] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto sm:px-4 sm:py-2 sm:text-xs"
            >
              <ShoppingBag className="h-3 w-3 stroke-[1.8] sm:h-3.5 sm:w-3.5" />
              {outOfStock ? 'Unavailable' : 'Add'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
