import React, { useState } from 'react';
import { Heart, Menu, ShieldCheck, ShoppingBag, X } from 'lucide-react';

interface HeaderProps {
  activeView: 'store' | 'admin';
  cartCount: number;
  wishlistCount: number;
  isAdminUser: boolean;
  onNavigateSection: (sectionId: string) => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onToggleAdminView: () => void;
}

const NAV_ITEMS = [
  { label: 'Home', target: 'home' },
  { label: 'Shop', target: 'shop' },
  { label: 'Categories', target: 'categories' },
  { label: 'About Us', target: 'about' },
  { label: 'Contact', target: 'contact' },
];

export const Header: React.FC<HeaderProps> = ({
  activeView,
  cartCount,
  wishlistCount,
  isAdminUser,
  onNavigateSection,
  onOpenCart,
  onOpenWishlist,
  onToggleAdminView,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (target: string) => {
    setMobileOpen(false);
    onNavigateSection(target);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8DCD1] bg-[#FFF9F1]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:gap-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="min-w-0 cursor-pointer truncate whitespace-nowrap font-serif-luxury text-lg font-semibold tracking-tight text-[#4A1830] transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4A1830] sm:text-xl lg:shrink-0 lg:text-2xl"
        >
          AY Sarees and Accessories
        </button>

        {/* Zone 2: Clean single-line nav links */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#5C524B]"
        >
          {NAV_ITEMS.map((item) => (
            <button
              key={item.target}
              type="button"
              onClick={() => handleNavClick(item.target)}
              className="group relative cursor-pointer whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#4A1830] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4A1830]"
            >
              {item.label}
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-0.5 h-[1px] origin-left scale-x-0 bg-[#D8B98A] transition-transform duration-200 group-hover:scale-x-100"
              />
            </button>
          ))}
        </nav>

        {/* Zone 3: Functional commerce actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenWishlist}
            aria-label={`Open wishlist (${wishlistCount} saved)`}
            className="relative inline-flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center rounded-full text-[#292421] transition-colors hover:bg-[#E8DCD1]/60 hover:text-[#4A1830] focus-visible:outline-2 focus-visible:outline-[#4A1830]"
          >
            <Heart className="h-[18px] w-[18px] sm:h-[19px] sm:w-[19px] stroke-[1.6]" />
            {wishlistCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#4A1830] px-1 text-[10px] font-semibold leading-none text-[#FFF9F1] tabular-nums">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping cart (${cartCount} items)`}
            className="relative inline-flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center rounded-full text-[#292421] transition-colors hover:bg-[#E8DCD1]/60 hover:text-[#4A1830] focus-visible:outline-2 focus-visible:outline-[#4A1830]"
          >
            <ShoppingBag className="h-[18px] w-[18px] sm:h-[19px] sm:w-[19px] stroke-[1.6]" />
            {cartCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#4A1830] px-1 text-[10px] font-semibold leading-none text-[#FFF9F1] tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleAdminView}
            className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A1830] sm:px-4 ${
              activeView === 'admin'
                ? 'bg-[#292421] text-[#FFF9F1] hover:bg-[#4A1830]'
                : 'bg-[#4A1830] text-[#FFF9F1] hover:bg-[#361022]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#D8B98A]" />
            <span>{activeView === 'admin' ? 'Storefront' : isAdminUser ? 'Admin Panel' : 'Admin'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#292421] transition-colors hover:bg-[#E8DCD1]/60 lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation sheet */}
      {mobileOpen && (
        <div className="border-t border-[#E8DCD1] bg-[#FFF9F1] px-4 pb-5 pt-3 lg:hidden">
          <div className="flex flex-col space-y-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.target}
                type="button"
                onClick={() => handleNavClick(item.target)}
                className="flex min-h-[44px] cursor-pointer items-center rounded-lg px-3 text-left text-sm font-medium text-[#292421] transition-colors hover:bg-[#E8DCD1]/50 hover:text-[#4A1830]"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onToggleAdminView();
              }}
              className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#4A1830] px-3 text-left text-sm font-semibold text-[#FFF9F1]"
            >
              <ShieldCheck className="h-4 w-4 text-[#D8B98A]" />
              {activeView === 'admin' ? 'Return to Storefront' : 'Owner Admin Dashboard'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
