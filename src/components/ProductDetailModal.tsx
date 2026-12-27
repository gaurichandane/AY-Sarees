import React, { useEffect, useState } from 'react';
import {
  Check,
  Heart,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  formatPrice,
  getDiscountPercent,
  type Product,
  type ProductReview,
} from '../types';
import { AtelierCrestSvg } from './ProductVisual';

interface ProductDetailModalProps {
  product: Product;
  isWishlisted: boolean;
  onClose: () => void;
  onAddToCart: (
    product: Product,
    quantity: number,
    selectedColor: string,
    selectedSize: string,
  ) => void;
  onBuyNow: (
    product: Product,
    quantity: number,
    selectedColor: string,
    selectedSize: string,
  ) => void;
  onToggleWishlist: (product: Product) => void;
  onReviewAdded: (productId: number) => void;
  onNotify: (message: string, type: 'success' | 'error') => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isWishlisted,
  onClose,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onReviewAdded,
  onNotify,
}) => {
  const [selectedColor, setSelectedColor] = useState(product.colors[0] ?? '');
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] ?? '');
  const [quantity, setQuantity] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  const [detailLoading, setDetailLoading] = useState(true);
  const [reviews, setReviews] = useState<ProductReview[]>(product.reviews ?? []);
  const [avgRatingTenths, setAvgRatingTenths] = useState(product.ratingTenths);
  const [reviewCount, setReviewCount] = useState(product.reviewCount);

  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setSelectedColor(product.colors[0] ?? '');
    setSelectedSize(product.sizes[0] ?? '');
    setQuantity(1);
    setZoomed(false);
    setImgFailed(false);

    let active = true;
    setDetailLoading(true);

    fetch(`/api/products/${product.id}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed'))))
      .then((data: { product?: Product }) => {
        if (!active || !data.product) return;
        setReviews(data.product.reviews ?? []);
        setAvgRatingTenths(data.product.ratingTenths);
        setReviewCount(data.product.reviewCount);
      })
      .catch(() => {
        // Keep initial product values quietly if detail refresh fails
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
    // Reset selection only when opening a different product
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  useEffect(() => {
    if (product.stock > 0) {
      setQuantity((q) => Math.min(Math.max(1, q), product.stock));
    }
  }, [product.stock]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const discount = getDiscountPercent(product.originalPriceCents, product.priceCents);
  const outOfStock = product.stock <= 0;

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomed) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  const handleSubmitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reviewAuthor.trim() || !reviewTitle.trim() || !reviewComment.trim()) {
      onNotify('Please complete all review fields.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      const response = await fetch(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: reviewAuthor.trim(),
          rating: reviewRating,
          title: reviewTitle.trim(),
          comment: reviewComment.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to submit review.');
      }
      const added: ProductReview = data.review;
      const nextReviews = [added, ...reviews];
      setReviews(nextReviews);
      const avg =
        nextReviews.reduce((acc, r) => acc + r.rating, 0) / nextReviews.length;
      setAvgRatingTenths(Math.round(avg * 10));
      setReviewCount(nextReviews.length);
      setReviewAuthor('');
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
      setShowReviewForm(false);
      onReviewAdded(product.id);
      onNotify('Thank you — your review has been published.', 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Unable to submit review.',
        'error',
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#292421]/65 p-3 backdrop-blur-xs sm:items-center sm:p-6 animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative my-4 w-full max-w-6xl overflow-hidden rounded-3xl border border-[#E8DCD1] bg-[#FFF9F1] shadow-[0_32px_80px_-20px_rgba(41,36,33,0.45)] animate-panel-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar inside modal */}
        <div className="flex items-center justify-between border-b border-[#E8DCD1] bg-[#FAF2E6] px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-2 text-xs text-[#5C524B]">
            <span>{product.category}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono text-[#4A1830]">{product.sku}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E8DCD1] bg-[#FFF9F1] px-3.5 py-1.5 text-xs font-medium text-[#292421] transition-colors hover:border-[#4A1830] hover:text-[#4A1830]"
          >
            <X className="h-4 w-4" />
            <span>Back to Gallery</span>
          </button>
        </div>

        {/* Main 2-column detail grid */}
        <div className="max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 gap-8 p-5 sm:p-8 lg:grid-cols-12 lg:gap-10">
            {/* Left column: Large Zoomable Image */}
            <div className="lg:col-span-6">
              <div
                onClick={() => {
                  if (product.imageUrl && !imgFailed) {
                    setZoomed((z) => !z);
                  }
                }}
                onMouseMove={handleMouseMove}
                onMouseLeave={() => setZoomed(false)}
                className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E8DCD1] bg-[#E8DCD1] ${
                  product.imageUrl && !imgFailed
                    ? zoomed
                      ? 'cursor-zoom-out'
                      : 'cursor-zoom-in'
                    : ''
                }`}
              >
                {product.imageUrl && !imgFailed ? (
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    style={{
                      transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                      transform: zoomed ? 'scale(2.15)' : 'scale(1)',
                    }}
                    className="h-full w-full object-cover transition-transform duration-200 ease-out"
                  />
                ) : (
                  <AtelierCrestSvg sku={product.sku} title={product.name} />
                )}

                {product.imageUrl && !imgFailed && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setZoomed((z) => !z);
                    }}
                    aria-label={zoomed ? 'Zoom out image' : 'Zoom in image'}
                    className="absolute bottom-3.5 right-3.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#292421]/80 px-3.5 py-2 text-xs font-medium text-[#FFF9F1] backdrop-blur-sm transition-colors hover:bg-[#4A1830]"
                  >
                    {zoomed ? (
                      <>
                        <ZoomOut className="h-3.5 w-3.5" />
                        <span>Reset Zoom</span>
                      </>
                    ) : (
                      <>
                        <ZoomIn className="h-3.5 w-3.5" />
                        <span>Click to Zoom</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <p className="mt-3 text-xs text-[#5C524B]">
                {product.imageUrl && !imgFailed
                  ? 'Click the image and glide your cursor to inspect texture, stitching, and finish.'
                  : 'Custom monogrammed presentation crafted to order in our atelier.'}
              </p>

              {/* Specifications hairline table beneath image on desktop */}
              <div className="mt-8 hidden rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-6 lg:block">
                <h3 className="font-serif-luxury text-xl font-semibold text-[#292421]">
                  Material & Specifications
                </h3>
                <p className="mt-1 text-xs text-[#5C524B]">{product.material}</p>
                <dl className="mt-4 divide-y divide-[#E8DCD1] text-sm">
                  {product.specifications.map((spec) => (
                    <div
                      key={spec.label}
                      className="flex items-start justify-between gap-4 py-2.5"
                    >
                      <dt className="text-[#5C524B]">{spec.label}</dt>
                      <dd className="text-right font-medium text-[#292421]">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            {/* Right column: Contiguous Purchase Module */}
            <div className="flex flex-col lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C524B]">
                <span className="font-medium text-[#4A1830]">{product.collection}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">ID: {product.sku}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums text-[#292421]">
                  <Star className="h-3.5 w-3.5 fill-[#D8B98A] text-[#D8B98A]" />
                  <strong>{(avgRatingTenths / 10).toFixed(1)}</strong>
                  <span className="text-[#5C524B]">({reviewCount} reviews)</span>
                </span>
              </div>

              <h2
                id="pdp-title"
                className="mt-3 font-serif-luxury text-3xl font-semibold leading-tight text-[#292421] sm:text-4xl text-balance"
              >
                {product.name}
              </h2>

              {/* Pricing */}
              <div className="mt-4 flex flex-wrap items-baseline gap-3 tabular-nums">
                <span className="text-3xl font-semibold text-[#4A1830]">
                  {formatPrice(product.priceCents)}
                </span>
                {discount > 0 && (
                  <>
                    <span className="text-base text-[#5C524B] line-through">
                      {formatPrice(product.originalPriceCents)}
                    </span>
                    <span className="text-xs font-semibold text-[#4A1830]">
                      {discount}% off
                    </span>
                  </>
                )}
              </div>

              {/* Availability */}
              <div className="mt-3 text-sm">
                {outOfStock ? (
                  <span className="font-medium text-[#7A2030]">
                    Currently Out of Stock
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#292421]">
                    <Check className="h-4 w-4 text-[#4A1830]" />
                    In Stock — {product.stock} available for dispatch
                  </span>
                )}
              </div>

              <p className="mt-5 text-[15px] leading-relaxed text-[#5C524B]">
                {product.description}
              </p>

              {/* Color selector */}
              {product.colors.length > 0 && (
                <div className="mt-6">
                  <div className="text-xs font-semibold text-[#292421]">
                    Color / Finish:{' '}
                    <span className="font-normal text-[#5C524B]">{selectedColor}</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {product.colors.map((color) => {
                      const active = selectedColor === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setSelectedColor(color)}
                          className={`cursor-pointer whitespace-nowrap rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#4A1830] bg-[#4A1830] text-[#FFF9F1]'
                              : 'border-[#E8DCD1] bg-[#FAF2E6] text-[#292421] hover:border-[#D8B98A]'
                          }`}
                        >
                          {color}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Size selector */}
              {product.sizes.length > 0 && (
                <div className="mt-5">
                  <div className="text-xs font-semibold text-[#292421]">
                    Size / Edition:{' '}
                    <span className="font-normal text-[#5C524B]">{selectedSize}</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {product.sizes.map((size) => {
                      const active = selectedSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setSelectedSize(size)}
                          className={`cursor-pointer whitespace-nowrap rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#4A1830] bg-[#4A1830] text-[#FFF9F1]'
                              : 'border-[#E8DCD1] bg-[#FAF2E6] text-[#292421] hover:border-[#D8B98A]'
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity & primary CTAs */}
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="inline-flex h-12 items-center justify-between rounded-full border border-[#E8DCD1] bg-[#FAF2E6] px-2 sm:w-36">
                  <button
                    type="button"
                    disabled={quantity <= 1 || outOfStock}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#292421] transition-colors hover:bg-[#E8DCD1] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold tabular-nums text-[#292421]">
                    {outOfStock ? 0 : quantity}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= product.stock || outOfStock}
                    onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                    aria-label="Increase quantity"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#292421] transition-colors hover:bg-[#E8DCD1] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() =>
                    onAddToCart(product, quantity, selectedColor, selectedSize)
                  }
                  className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#4A1830] px-6 text-sm font-semibold text-[#FFF9F1] transition-colors hover:bg-[#361022] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ShoppingBag className="h-4 w-4 text-[#D8B98A]" />
                  {outOfStock ? 'Out of Stock' : 'Add to Cart'}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product)}
                  aria-label={
                    isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'
                  }
                  className={`inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                    isWishlisted
                      ? 'border-[#4A1830] bg-[#4A1830]/10 text-[#4A1830]'
                      : 'border-[#E8DCD1] bg-[#FAF2E6] text-[#292421] hover:border-[#4A1830]'
                  }`}
                >
                  <Heart
                    className={`h-5 w-5 stroke-[1.6] ${
                      isWishlisted ? 'fill-[#4A1830] text-[#4A1830]' : ''
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() =>
                  onBuyNow(product, quantity, selectedColor, selectedSize)
                }
                className="mt-3 inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-full border border-[#D8B98A] bg-[#D8B98A]/25 px-6 text-sm font-semibold text-[#292421] transition-colors hover:bg-[#D8B98A]/45 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Buy Now — {formatPrice(product.priceCents * quantity)}
              </button>

              <p className="mt-4 text-xs text-[#5C524B]">
                Complimentary insured express delivery on orders over ₹2,000 · 30-day
                atelier returns · Signature gift packaging included.
              </p>

              {/* Specs on mobile/tablet */}
              <div className="mt-8 rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-5 lg:hidden">
                <h3 className="font-serif-luxury text-xl font-semibold text-[#292421]">
                  Material & Specifications
                </h3>
                <p className="mt-1 text-xs text-[#5C524B]">{product.material}</p>
                <dl className="mt-4 divide-y divide-[#E8DCD1] text-sm">
                  {product.specifications.map((spec) => (
                    <div
                      key={spec.label}
                      className="flex items-start justify-between gap-4 py-2.5"
                    >
                      <dt className="text-[#5C524B]">{spec.label}</dt>
                      <dd className="text-right font-medium text-[#292421]">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Customer Reviews */}
              <section className="mt-10 border-t border-[#E8DCD1] pt-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif-luxury text-2xl font-semibold text-[#292421]">
                      Client Reviews
                    </h3>
                    <p className="text-xs text-[#5C524B] tabular-nums">
                      {(avgRatingTenths / 10).toFixed(1)} out of 5 across {reviewCount}{' '}
                      verified impressions
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowReviewForm((prev) => !prev)}
                    className="cursor-pointer rounded-full border border-[#4A1830]/25 bg-[#FAF2E6] px-4 py-2 text-xs font-semibold text-[#4A1830] transition-colors hover:border-[#4A1830] hover:bg-[#4A1830] hover:text-[#FFF9F1]"
                  >
                    {showReviewForm ? 'Cancel' : 'Write a Review'}
                  </button>
                </div>

                {showReviewForm && (
                  <form
                    onSubmit={handleSubmitReview}
                    className="mt-5 space-y-3 rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-5"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#292421]">
                          Your Name
                        </label>
                        <input
                          type="text"
                          required
                          value={reviewAuthor}
                          onChange={(e) => setReviewAuthor(e.target.value)}
                          placeholder="Claire Beaumont"
                          className="w-full rounded-xl border border-[#E8DCD1] bg-[#FFF9F1] px-3.5 py-2 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#292421]">
                          Rating
                        </label>
                        <div className="flex h-[38px] items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setReviewRating(star)}
                              aria-label={`Rate ${star} out of 5`}
                              className="cursor-pointer p-1"
                            >
                              <Star
                                className={`h-5 w-5 transition-colors ${
                                  star <= reviewRating
                                    ? 'fill-[#D8B98A] text-[#D8B98A]'
                                    : 'text-[#E8DCD1]'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#292421]">
                        Headline
                      </label>
                      <input
                        type="text"
                        required
                        value={reviewTitle}
                        onChange={(e) => setReviewTitle(e.target.value)}
                        placeholder="Refined craftsmanship and packaging"
                        className="w-full rounded-xl border border-[#E8DCD1] bg-[#FFF9F1] px-3.5 py-2 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#292421]">
                        Your Impression
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Share what stood out about the finish, fit, or presentation..."
                        className="w-full rounded-xl border border-[#E8DCD1] bg-[#FFF9F1] px-3.5 py-2 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#4A1830] px-5 py-2 text-xs font-semibold text-[#FFF9F1] transition-colors hover:bg-[#361022] disabled:opacity-50"
                    >
                      {submittingReview && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      Publish Review
                    </button>
                  </form>
                )}

                <div className="mt-5 space-y-4">
                  {detailLoading && reviews.length === 0 ? (
                    <div className="flex items-center gap-2 py-4 text-sm text-[#5C524B]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#4A1830]" />
                      Loading client reviews...
                    </div>
                  ) : reviews.length === 0 ? (
                    <p className="py-3 text-sm text-[#5C524B]">
                      No client reviews yet. Be the first to share your impression.
                    </p>
                  ) : (
                    reviews.map((review) => (
                      <article
                        key={review.id}
                        className="border-b border-[#E8DCD1]/80 pb-4 last:border-b-0"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                className={`h-3.5 w-3.5 ${
                                  i < review.rating
                                    ? 'fill-[#D8B98A] text-[#D8B98A]'
                                    : 'text-[#E8DCD1]'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-xs text-[#5C524B]">
                            {review.authorName}
                            {review.verifiedPurchase ? ' · Verified Buyer' : ''}
                          </span>
                        </div>
                        <h4 className="mt-2 text-sm font-semibold text-[#292421]">
                          {review.title}
                        </h4>
                        <p className="mt-1 text-sm leading-relaxed text-[#5C524B]">
                          {review.comment}
                        </p>
                      </article>
                    ))
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
