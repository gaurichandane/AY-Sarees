import React, { useEffect } from 'react';
import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatPrice, type Product } from '../types';
import { ProductVisual } from './ProductVisual';

interface WishlistDrawerProps {
  isOpen: boolean;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onRemove: (product: Product) => void;
  onMoveToCart: (product: Product) => void;
}

export const WishlistDrawer: React.FC<WishlistDrawerProps> = ({
  isOpen,
  products,
  onClose,
  onSelectProduct,
  onRemove,
  onMoveToCart,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#292421]/55 backdrop-blur-xs animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-label="Wishlist"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-[#E8DCD1] bg-[#FFF9F1] shadow-2xl animate-panel-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E8DCD1] bg-[#FAF2E6] px-6 py-4">
          <h2 className="font-serif-luxury text-2xl font-semibold text-[#292421]">
            Saved Pieces
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#292421] transition-colors hover:bg-[#E8DCD1]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {products.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Heart className="h-10 w-10 stroke-[1.2] text-[#D8B98A]" />
              <h3 className="mt-4 font-serif-luxury text-2xl font-semibold text-[#292421]">
                Nothing saved yet
              </h3>
              <p className="mt-1.5 max-w-xs text-sm text-[#5C524B]">
                Tap the heart on any creation to keep your favorite editions close at
                hand.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="flex gap-4 border-b border-[#E8DCD1] pb-4 last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectProduct(product);
                    }}
                    className="w-24 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-[#E8DCD1]"
                  >
                    <ProductVisual
                      src={product.imageUrl}
                      alt={product.name}
                      sku={product.sku}
                      aspectClass="aspect-[4/3]"
                    />
                  </button>
                  <div className="flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(product);
                        }}
                        className="cursor-pointer text-left font-serif-luxury text-lg font-semibold leading-snug text-[#292421] hover:text-[#4A1830]"
                      >
                        {product.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(product)}
                        aria-label={`Remove ${product.name} from wishlist`}
                        className="cursor-pointer rounded-full p-1 text-[#5C524B] hover:bg-[#E8DCD1] hover:text-[#7A2030]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <span className="mt-0.5 text-sm font-semibold tabular-nums text-[#4A1830]">
                      {formatPrice(product.priceCents)}
                    </span>
                    <div className="mt-auto pt-3">
                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        onClick={() => onMoveToCart(product)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#4A1830] px-4 py-1.5 text-xs font-semibold text-[#FFF9F1] transition-colors hover:bg-[#361022] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <ShoppingBag className="h-3.5 w-3.5 text-[#D8B98A]" />
                        {product.stock > 0 ? 'Add to Bag' : 'Out of Stock'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
