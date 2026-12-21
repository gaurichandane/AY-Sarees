import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { WishlistDrawer } from './components/WishlistDrawer';
import { auth, authFetch } from './lib/firebase';
import {
  CATEGORIES,
  HERO_CAMPAIGN_IMAGE,
  getCartItemKey,
  type AuthUserProfile,
  type CartItem,
  type Product,
} from './types';

const CART_STORAGE_KEY = 'maison_aurelia_cart_v1';
const WISHLIST_STORAGE_KEY = 'maison_aurelia_wishlist_v1';

type CollectionTab = 'all' | 'featured' | 'new' | 'bestsellers';

function loadStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadStoredWishlist(): number[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is number => typeof id === 'number')
      : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<'store' | 'admin'>('store');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [collectionTab, setCollectionTab] = useState<CollectionTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [startAtCheckout, setStartAtCheckout] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>(loadStoredCart);
  const [wishlistIds, setWishlistIds] = useState<number[]>(loadStoredWishlist);

  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  const notify = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist cart & guest wishlist in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota warnings
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota warnings
    }
  }, [wishlistIds]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/products');
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to load the collection.');
      }
      const nextProducts: Product[] = data.products ?? [];
      setProducts(nextProducts);
      setSelectedProduct((prev) =>
        prev ? nextProducts.find((p) => p.id === prev.id) ?? null : null,
      );
      // Keep localStorage cart aligned with live prices, stock, and deletions
      setCartItems((prev) =>
        prev
          .map((item) => {
            const live = nextProducts.find((p) => p.id === item.productId);
            if (!live || live.stock <= 0) return null;
            return {
              ...item,
              sku: live.sku,
              name: live.name,
              category: live.category,
              imageUrl: live.imageUrl,
              unitPriceCents: live.priceCents,
              originalPriceCents: live.originalPriceCents,
              maxStock: live.stock,
              quantity: Math.min(item.quantity, live.stock),
            };
          })
          .filter((item): item is CartItem => item !== null),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load the AY Sarees collection.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const syncAuthProfile = useCallback(async () => {
    setAuthLoading(true);
    if (!auth.currentUser) {
      setAuthUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const response = await authFetch('/api/me');
      if (!response.ok) {
        setAuthUser(null);
      } else {
        const data = await response.json();
        setAuthUser(data.user ?? null);

        // Also pull persisted wishlist from server
        const wishRes = await authFetch('/api/wishlist');
        if (wishRes.ok) {
          const wishData = await wishRes.json();
          if (Array.isArray(wishData.productIds)) {
            setWishlistIds((prev) =>
              [...new Set([...prev, ...wishData.productIds])],
            );
          }
        }
      }
    } catch {
      setAuthUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      syncAuthProfile();
    });
    return () => unsubscribe();
  }, [syncAuthProfile]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      if (selectedCategory !== 'All' && product.category !== selectedCategory) {
        return false;
      }
      if (collectionTab === 'featured' && !product.isFeatured) return false;
      if (collectionTab === 'new' && !product.isNewArrival) return false;
      if (collectionTab === 'bestsellers' && !product.isBestSeller) return false;
      if (q) {
        const haystack =
          `${product.name} ${product.sku} ${product.category} ${product.material} ${product.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (sortBy) {
      case 'price_asc':
        sorted.sort((a, b) => a.priceCents - b.priceCents);
        break;
      case 'price_desc':
        sorted.sort((a, b) => b.priceCents - a.priceCents);
        break;
      case 'rating':
        sorted.sort((a, b) => b.ratingTenths - a.ratingTenths);
        break;
      case 'newest':
        sorted.sort((a, b) => b.id - a.id);
        break;
      default:
        sorted.sort(
          (a, b) =>
            Number(b.isFeatured) - Number(a.isFeatured) ||
            Number(b.isBestSeller) - Number(a.isBestSeller),
        );
        break;
    }
    return sorted;
  }, [products, selectedCategory, collectionTab, searchQuery, sortBy]);

  const wishlistedProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds],
  );

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = useCallback(
    (
      product: Product,
      quantity = 1,
      selectedColor?: string,
      selectedSize?: string,
    ) => {
      if (product.stock <= 0) {
        notify('This creation is currently out of stock.', 'error');
        return;
      }
      const color = selectedColor ?? product.colors[0] ?? '';
      const size = selectedSize ?? product.sizes[0] ?? '';
      const key = getCartItemKey(product.id, color, size);

      const existing = cartItems.find((i) => i.key === key);
      if (existing && existing.quantity >= product.stock) {
        notify(`Maximum available stock (${product.stock}) is already in your bag.`, 'error');
        return;
      }

      setCartItems((prev) => {
        const current = prev.find((i) => i.key === key);
        if (current) {
          const nextQty = Math.min(product.stock, current.quantity + quantity);
          return prev.map((i) =>
            i.key === key
              ? { ...i, quantity: nextQty, maxStock: product.stock }
              : i,
          );
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            sku: product.sku,
            name: product.name,
            category: product.category,
            imageUrl: product.imageUrl,
            unitPriceCents: product.priceCents,
            originalPriceCents: product.originalPriceCents,
            quantity: Math.min(product.stock, quantity),
            selectedColor: color,
            selectedSize: size,
            maxStock: product.stock,
          },
        ];
      });
      notify(`${product.name} added to your shopping bag.`, 'success');
    },
    [cartItems, notify],
  );

  const handleBuyNow = useCallback(
    (
      product: Product,
      quantity: number,
      selectedColor: string,
      selectedSize: string,
    ) => {
      handleAddToCart(product, quantity, selectedColor, selectedSize);
      setSelectedProduct(null);
      setStartAtCheckout(true);
      setCartOpen(true);
    },
    [handleAddToCart],
  );

  const handleUpdateCartQuantity = useCallback((key: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const next = Math.min(item.maxStock, item.quantity + delta);
          return next <= 0 ? null : { ...item, quantity: next };
        })
        .filter((item): item is CartItem => item !== null),
    );
  }, []);

  const handleRemoveCartItem = useCallback((key: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const handleToggleWishlist = useCallback(
    async (product: Product) => {
      const alreadySaved = wishlistIds.includes(product.id);
      setWishlistIds((prev) =>
        alreadySaved
          ? prev.filter((id) => id !== product.id)
          : [...prev, product.id],
      );
      notify(
        alreadySaved
          ? `Removed ${product.name} from wishlist.`
          : `Saved ${product.name} to wishlist.`,
        'success',
      );

      if (auth.currentUser) {
        try {
          await authFetch(`/api/wishlist/${product.id}`, { method: 'POST' });
        } catch {
          // Local state stays responsive if sync skips
        }
      }
    },
    [wishlistIds, notify],
  );

  const handleNavigateSection = useCallback(
    (sectionId: string) => {
      if (activeView !== 'store') {
        setActiveView('store');
        window.setTimeout(() => {
          const el = document.getElementById(sectionId);
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      } else {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [activeView],
  );

  const clearFilters = () => {
    setSelectedCategory('All');
    setCollectionTab('all');
    setSearchQuery('');
    setSortBy('featured');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FFF9F1] text-[#292421]">
      <Header
        activeView={activeView}
        cartCount={totalCartCount}
        wishlistCount={wishlistIds.length}
        isAdminUser={authUser?.role === 'admin'}
        onNavigateSection={handleNavigateSection}
        onOpenCart={() => {
          setStartAtCheckout(false);
          setCartOpen(true);
        }}
        onOpenWishlist={() => setWishlistOpen(true)}
        onToggleAdminView={() => {
          setActiveView((prev) => (prev === 'admin' ? 'store' : 'admin'));
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {activeView === 'admin' ? (
        <div className="flex-1">
          <AdminDashboard
            products={products}
            authUser={authUser}
            authLoading={authLoading}
            onAuthChange={syncAuthProfile}
            onProductsChanged={fetchProducts}
            onReturnToStore={() => setActiveView('store')}
            onNotify={notify}
          />
        </div>
      ) : (
        <main className="flex-1">
          {/* 1. Hero Campaign Banner */}
          <section id="home" className="relative w-full overflow-hidden bg-[#292421]">
            <div className="relative mx-auto aspect-[16/10] max-h-[640px] w-full max-w-[1600px] sm:aspect-[16/8]">
              <img
                src={HERO_CAMPAIGN_IMAGE}
                alt="AY Sarees luxury showcase featuring burgundy leather, gold timepiece, crystal perfume bottle, and silk scarf on travertine stone"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
              {/* Measured gradient scrim for WCAG AA contrast */}
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#292421]/85 via-[#292421]/35 to-transparent sm:bg-gradient-to-r sm:from-[#292421]/85 sm:via-[#292421]/45 sm:to-transparent"
                aria-hidden="true"
              />

              <div className="absolute inset-0 mx-auto flex max-w-7xl flex-col justify-end px-5 pb-9 sm:justify-center sm:px-8 sm:pb-0 lg:px-10">
                <div className="max-w-xl animate-fade-slide-up">
                  <p className="text-xs font-medium tracking-[0.18em] text-[#D8B98A]">
                    Winter Atelier Collection
                  </p>
                  <h1 className="mt-3 font-serif-luxury text-4xl font-semibold leading-[1.08] text-[#FFF9F1] sm:text-5xl lg:text-6xl text-balance">
                    Timeless Craft, Royal Presence
                  </h1>
                  <p className="mt-4 max-w-md text-sm leading-relaxed text-[#E8DCD1] sm:text-base">
                    Hand-sculpted Florentine leather, Swiss mechanical horology, Como
                    mulberry silk, and rare Grasse extraits crafted for enduring grace.
                  </p>
                  <div className="mt-7 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => handleNavigateSection('shop')}
                      className="inline-flex h-12 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-[#D8B98A] px-7 text-sm font-semibold text-[#292421] transition-colors hover:bg-[#EBD8B8]"
                    >
                      Explore Collection
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCollectionTab('new');
                        setSelectedCategory('All');
                        handleNavigateSection('shop');
                      }}
                      className="cursor-pointer whitespace-nowrap border-b border-[#D8B98A]/70 pb-0.5 text-sm font-medium text-[#FFF9F1] transition-colors hover:border-[#FFF9F1] hover:text-[#D8B98A]"
                    >
                      View New Arrivals
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Search, Categories & Collection Filter Bar */}
          <section
            id="categories"
            className="border-b border-[#E8DCD1] bg-[#FAF2E6]"
          >
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                {/* Search bar */}
                <div className="relative w-full lg:max-w-sm">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C524B]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search pieces, materials, or product ID..."
                    aria-label="Search products"
                    className="h-11 w-full rounded-full border border-[#E8DCD1] bg-[#FFF9F1] pl-11 pr-10 text-sm text-[#292421] placeholder:text-[#5C524B]/70 focus:border-[#4A1830] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-[#5C524B] hover:text-[#4A1830]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Collection segmented filter + sort */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex rounded-full border border-[#E8DCD1] bg-[#FFF9F1] p-1">
                    {(
                      [
                        { id: 'all', label: 'All Pieces' },
                        { id: 'featured', label: 'Featured' },
                        { id: 'new', label: 'New Arrivals' },
                        { id: 'bestsellers', label: 'Best Sellers' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCollectionTab(tab.id)}
                        className={`cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          collectionTab === tab.id
                            ? 'bg-[#4A1830] text-[#FFF9F1]'
                            : 'text-[#5C524B] hover:text-[#292421]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <select
                    aria-label="Sort products"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="h-10 cursor-pointer rounded-full border border-[#E8DCD1] bg-[#FFF9F1] px-4 text-xs font-medium text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="rating">Highest Rated</option>
                    <option value="newest">Newest First</option>
                  </select>
                </div>
              </div>

              {/* Category filter strip */}
              <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
                {CATEGORIES.map((category) => {
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`cursor-pointer whitespace-nowrap shrink-0 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#4A1830] bg-[#4A1830] text-[#FFF9F1]'
                          : 'border-[#E8DCD1] bg-[#FFF9F1] text-[#5C524B] hover:border-[#D8B98A] hover:text-[#292421]'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. Product Collection Grid */}
          <section
            id="shop"
            className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
          >
            <div className="mb-9 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-serif-luxury text-3xl font-semibold text-[#292421] sm:text-4xl">
                  {selectedCategory === 'All'
                    ? collectionTab === 'new'
                      ? 'New Arrivals'
                      : collectionTab === 'bestsellers'
                        ? 'Best Sellers'
                        : collectionTab === 'featured'
                          ? 'Featured Editions'
                          : 'The House Collection'
                    : selectedCategory}
                </h2>
                <p className="mt-1 text-sm text-[#5C524B]">
                  Select any image to inspect craftsmanship with high-resolution zoom,
                  specifications, and client reviews.
                </p>
              </div>
              <p className="text-xs font-medium tabular-nums text-[#5C524B]">
                Showing {filteredProducts.length} of {products.length} pieces
              </p>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-24 text-sm text-[#5C524B]">
                <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#4A1830]" />
                Curating the AY Sarees gallery...
              </div>
            ) : error ? (
              <div className="rounded-3xl border border-[#7A2030]/20 bg-[#FAF2E6] p-10 text-center">
                <AlertCircle className="mx-auto h-8 w-8 text-[#7A2030]" />
                <h3 className="mt-3 font-serif-luxury text-2xl font-semibold text-[#292421]">
                  Unable to Load Collection
                </h3>
                <p className="mt-1.5 text-sm text-[#5C524B]">{error}</p>
                <button
                  type="button"
                  onClick={fetchProducts}
                  className="mt-5 cursor-pointer rounded-full bg-[#4A1830] px-6 py-2.5 text-xs font-semibold text-[#FFF9F1]"
                >
                  Try Again
                </button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="rounded-3xl border border-[#E8DCD1] bg-[#FAF2E6] p-12 text-center">
                <h3 className="font-serif-luxury text-2xl font-semibold text-[#292421]">
                  No pieces match your current selection
                </h3>
                <p className="mt-2 text-sm text-[#5C524B]">
                  Try clearing your search term or browsing all categories.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-6 cursor-pointer rounded-full bg-[#4A1830] px-6 py-2.5 text-xs font-semibold text-[#FFF9F1] hover:bg-[#361022]"
                >
                  View All Pieces
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onSelect={setSelectedProduct}
                    onToggleWishlist={handleToggleWishlist}
                    onQuickAdd={(p) => handleAddToCart(p, 1)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* 4. Craftsmanship & About Section */}
          <section
            id="about"
            className="border-t border-[#E8DCD1] bg-[#4A1830] text-[#FFF9F1]"
          >
            <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
              <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-12">
                <div className="lg:col-span-6">
                  <p className="text-xs font-medium tracking-[0.18em] text-[#D8B98A]">
                    The House Heritage
                  </p>
                  <h2 className="mt-3 font-serif-luxury text-3xl font-semibold leading-tight text-[#FFF9F1] sm:text-5xl text-balance">
                    Crafted across four historic European ateliers
                  </h2>
                  <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#E8DCD1] sm:text-[15px]">
                    Every AY Sarees edition is produced in curated runs using
                    vegetable-tanned leathers, solid 18k champagne gold, 18-momme silk
                    twill, and high-concentration French extraits—designed to age with
                    quiet dignity across generations.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-x-8 gap-y-8 border-t border-[#D8B98A]/30 pt-8 lg:col-span-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
                  <div>
                    <h3 className="font-serif-luxury text-xl font-semibold text-[#D8B98A]">
                      01. Florence
                    </h3>
                    <p className="mt-1.5 text-sm text-[#E8DCD1]/85">
                      Hand-finished full-grain calfskin structured bags with burnished
                      edges.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-serif-luxury text-xl font-semibold text-[#D8B98A]">
                      02. Geneva
                    </h3>
                    <p className="mt-1.5 text-sm text-[#E8DCD1]/85">
                      Ultra-thin mechanical chronographs regulated to heirloom
                      precision.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-serif-luxury text-xl font-semibold text-[#D8B98A]">
                      03. Como
                    </h3>
                    <p className="mt-1.5 text-sm text-[#E8DCD1]/85">
                      24-screen printed mulberry silk twill with hand-rolled borders.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-serif-luxury text-xl font-semibold text-[#D8B98A]">
                      04. Grasse
                    </h3>
                    <p className="mt-1.5 text-sm text-[#E8DCD1]/85">
                      32% concentration extraits bottled inside faceted crystal
                      flacons.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      <Footer
        onNavigateSection={handleNavigateSection}
        onOpenAdmin={() => {
          setActiveView('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Interactive Product Detail Modal with Zoom */}
      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          isWishlisted={wishlistIds.includes(selectedProduct.id)}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCart}
          onBuyNow={handleBuyNow}
          onToggleWishlist={handleToggleWishlist}
          onReviewAdded={() => {
            fetchProducts();
          }}
          onNotify={notify}
        />
      )}

      {/* Shopping Cart & Checkout Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        startAtCheckout={startAtCheckout}
        items={cartItems}
        onClose={() => {
          setCartOpen(false);
          setStartAtCheckout(false);
        }}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCartItems([])}
        onOrderPlaced={() => {
          fetchProducts();
        }}
        onNotify={notify}
      />

      {/* Wishlist Drawer */}
      <WishlistDrawer
        isOpen={wishlistOpen}
        products={wishlistedProducts}
        onClose={() => setWishlistOpen(false)}
        onSelectProduct={setSelectedProduct}
        onRemove={handleToggleWishlist}
        onMoveToCart={(product) => {
          handleAddToCart(product, 1);
          setWishlistOpen(false);
          setStartAtCheckout(false);
          setCartOpen(true);
        }}
      />

      {/* Global Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-[60] flex max-w-sm items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-xl animate-fade-slide-up ${
            toast.type === 'success'
              ? 'border-[#D8B98A]/60 bg-[#292421] text-[#FFF9F1]'
              : 'border-[#7A2030] bg-[#7A2030] text-[#FFF9F1]'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D8B98A]" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#FFF9F1]" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
