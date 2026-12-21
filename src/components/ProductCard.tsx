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
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-[#D8B98A] hover:shadow-[0_18px_36px_-18px_rgba(74,24,48,0.22)]">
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
          className="absolute right-3 top-3 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#FFF9F1]/90 text-[#4A1830] shadow-sm backdrop-blur-sm transition-all duration-200 hover:bg-[#FFF9F1] hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#4A1830]"
        >
          <Heart
            className={`h-4 w-4 stroke-[1.7] transition-colors ${
              isWishlisted ? 'fill-[#4A1830] text-[#4A1830]' : 'text-[#292421]'
            }`}
          />
        </button>
      </div>

      {/* Card body with consistent baseline alignment */}
      <div className="flex flex-1 flex-col p-5">
        {/* Clean unboxed metadata row */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#5C524B]">
          <div className="flex min-w-0 items-center gap-1.5 truncate">
            <span className="truncate">{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 font-mono text-[11px]">{product.sku}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1 tabular-nums text-[#292421]">
            <Star className="h-3.5 w-3.5 fill-[#D8B98A] text-[#D8B98A]" />
            <span className="font-medium">{rating}</span>
          </div>
        </div>

        {/* Clickable product title */}
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-2 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[#4A1830]"
        >
          <h3 className="font-serif-luxury text-xl font-semibold leading-snug text-[#292421] transition-colors group-hover:text-[#4A1830]">
            {product.name}
          </h3>
        </button>

        {/* Quiet stock & collection text line */}
        <p className="mt-1.5 text-xs text-[#5C524B]">
          {outOfStock ? (
            <span className="font-medium text-[#7A2030]">Sold out</span>
          ) : product.stock <= 6 ? (
            <span>Limited edition · {product.stock} remaining</span>
          ) : (
            <span>{product.isNewArrival ? 'New arrival' : product.isBestSeller ? 'Best seller' : 'Signature piece'}</span>
          )}
        </p>

        {/* Price baseline and action */}
        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-3 border-t border-[#E8DCD1]/80 pt-4">
          <div className="flex flex-col">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-base font-semibold text-[#292421]">
                {formatPrice(product.priceCents)}
              </span>
              {discount > 0 && (
                <span className="text-xs text-[#5C524B] line-through">
                  {formatPrice(product.originalPriceCents)}
                </span>
              )}
            </div>
            {discount > 0 && (
              <span className="text-[11px] font-medium text-[#4A1830]">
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
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-[#4A1830]/20 bg-[#FFF9F1] px-4 py-2 text-xs font-semibold text-[#4A1830] transition-colors hover:border-[#4A1830] hover:bg-[#4A1830] hover:text-[#FFF9F1] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ShoppingBag className="h-3.5 w-3.5 stroke-[1.8]" />
            {outOfStock ? 'Unavailable' : 'Add'}
          </button>
          </div>
        </div>
      </div>
    </article>
  );
};
