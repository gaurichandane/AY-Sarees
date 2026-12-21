import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { formatPrice, type CartItem, type Order } from '../types';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  isOpen: boolean;
  startAtCheckout?: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onOrderPlaced: (order: Order) => void;
  onNotify: (message: string, type: 'success' | 'error') => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  startAtCheckout = false,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onOrderPlaced,
  onNotify,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Card' | 'Cash on Delivery'>('Card');

  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setConfirmedOrder(null);
      setStep(startAtCheckout && items.length > 0 ? 'checkout' : 'cart');
      if (auth.currentUser) {
        setCustomerName((prev) => prev || auth.currentUser?.displayName || '');
        setCustomerEmail((prev) => prev || auth.currentUser?.email || '');
      }
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, startAtCheckout, items.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subtotalCents = items.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity,
    0,
  );
  const shippingCents = subtotalCents === 0 || subtotalCents >= 50000 ? 0 : 2500;
  const totalCents = subtotalCents + shippingCents;
  const remainingForFreeShipping = Math.max(0, 50000 - subtotalCents);

  const handlePlaceOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (items.length === 0) return;

    setSubmitting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (auth.currentUser) {
        const token = await auth.currentUser.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          shippingAddress: shippingAddress.trim(),
          city: city.trim(),
          postalCode: postalCode.trim(),
          paymentMethod,
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            selectedColor: item.selectedColor,
            selectedSize: item.selectedSize,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to place your order.');
      }

      setConfirmedOrder(data.order as Order);
      setStep('confirmed');
      onClearCart();
      onOrderPlaced(data.order as Order);
      onNotify(`Order ${data.order.orderNumber} confirmed.`, 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Unable to complete checkout.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#292421]/55 backdrop-blur-xs animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-[#E8DCD1] bg-[#FFF9F1] shadow-2xl animate-panel-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E8DCD1] bg-[#FAF2E6] px-6 py-4">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                aria-label="Return to shopping cart"
                className="cursor-pointer rounded-full p-1 text-[#292421] hover:bg-[#E8DCD1]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="font-serif-luxury text-2xl font-semibold text-[#292421]">
              {step === 'cart'
                ? 'Shopping Bag'
                : step === 'checkout'
                  ? 'Atelier Checkout'
                  : 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#292421] transition-colors hover:bg-[#E8DCD1]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        {step === 'confirmed' && confirmedOrder ? (
          <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#4A1830] text-[#D8B98A]">
              <CheckCircle2 className="h-8 w-8 stroke-[1.5]" />
            </div>
            <p className="mt-5 font-mono text-xs tracking-[0.16em] text-[#4A1830]">
              ORDER {confirmedOrder.orderNumber}
            </p>
            <h3 className="mt-2 font-serif-luxury text-3xl font-semibold text-[#292421]">
              Thank you, {confirmedOrder.customerName}
            </h3>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#5C524B]">
              Your pieces are being inspected and gift-wrapped for insured dispatch to{' '}
              {confirmedOrder.city}. A confirmation receipt has been recorded.
            </p>

            <div className="mt-6 w-full rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-5 text-left text-sm">
              <div className="flex justify-between py-1 text-[#5C524B]">
                <span>Payment</span>
                <span className="font-medium text-[#292421]">
                  {confirmedOrder.paymentMethod}
                </span>
              </div>
              <div className="flex justify-between py-1 text-[#5C524B]">
                <span>Status</span>
                <span className="font-medium text-[#4A1830]">
                  {confirmedOrder.status} — Preparing Shipment
                </span>
              </div>
              <div className="mt-2 flex justify-between border-t border-[#E8DCD1] pt-2.5 text-base font-semibold tabular-nums text-[#292421]">
                <span>Total Paid</span>
                <span>{formatPrice(confirmedOrder.totalCents)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setConfirmedOrder(null);
                setStep('cart');
                onClose();
              }}
              className="mt-7 w-full cursor-pointer rounded-full bg-[#4A1830] px-6 py-3 text-sm font-semibold text-[#FFF9F1] transition-colors hover:bg-[#361022]"
            >
              Continue Browsing
            </button>
          </div>
        ) : step === 'checkout' ? (
          <form
            onSubmit={handlePlaceOrder}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <p className="text-xs text-[#5C524B]">
                Complete your delivery information below. Complimentary insured courier
                applies automatically on orders of $500 or more.
              </p>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#292421]">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Victoria Sterling"
                  className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+1 212 555 0194"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#292421]">
                  Shipping Address
                </label>
                <input
                  type="text"
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="18 Rue Saint-Honoré, Suite 4"
                  className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Paris"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Postal Code
                  </label>
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="75001"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-[#292421]">
                  Payment Method
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['Card', 'Cash on Delivery'] as const).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                        paymentMethod === method
                          ? 'border-[#4A1830] bg-[#4A1830] text-[#FFF9F1]'
                          : 'border-[#E8DCD1] bg-[#FAF2E6] text-[#292421] hover:border-[#D8B98A]'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-4 text-sm tabular-nums">
                <div className="flex justify-between text-[#5C524B]">
                  <span>Items ({items.reduce((s, i) => s + i.quantity, 0)})</span>
                  <span>{formatPrice(subtotalCents)}</span>
                </div>
                <div className="mt-1.5 flex justify-between text-[#5C524B]">
                  <span>Insured Express Courier</span>
                  <span>{shippingCents === 0 ? 'Complimentary' : formatPrice(shippingCents)}</span>
                </div>
                <div className="mt-3 flex justify-between border-t border-[#E8DCD1] pt-3 text-base font-semibold text-[#292421]">
                  <span>Total Due</span>
                  <span>{formatPrice(totalCents)}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-[#E8DCD1] bg-[#FAF2E6] px-6 py-4">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#4A1830] px-6 text-sm font-semibold text-[#FFF9F1] transition-colors hover:bg-[#361022] disabled:opacity-55"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Place Order · {formatPrice(totalCents)}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ShoppingBag className="h-10 w-10 stroke-[1.2] text-[#D8B98A]" />
                  <h3 className="mt-4 font-serif-luxury text-2xl font-semibold text-[#292421]">
                    Your bag is empty
                  </h3>
                  <p className="mt-1.5 max-w-xs text-sm text-[#5C524B]">
                    Explore our curated leather goods, fine timepieces, and silk
                    editions to begin your collection.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 cursor-pointer rounded-full bg-[#4A1830] px-6 py-2.5 text-xs font-semibold text-[#FFF9F1] hover:bg-[#361022]"
                  >
                    Explore Collection
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {remainingForFreeShipping > 0 ? (
                    <p className="rounded-xl bg-[#FAF2E6] px-3.5 py-2.5 text-xs text-[#5C524B]">
                      Add{' '}
                      <strong className="text-[#4A1830]">
                        {formatPrice(remainingForFreeShipping)}
                      </strong>{' '}
                      more for complimentary insured express delivery.
                    </p>
                  ) : (
                    <p className="rounded-xl bg-[#4A1830]/10 px-3.5 py-2.5 text-xs font-medium text-[#4A1830]">
                      Complimentary insured express delivery unlocked.
                    </p>
                  )}

                  {items.map((item) => (
                    <div
                      key={item.key}
                      className="flex gap-4 border-b border-[#E8DCD1] pb-4 last:border-b-0"
                    >
                      <div className="w-24 shrink-0 overflow-hidden rounded-xl border border-[#E8DCD1]">
                        <ProductVisual
                          src={item.imageUrl}
                          alt={item.name}
                          sku={item.sku}
                          aspectClass="aspect-[4/3]"
                        />
                      </div>

                      <div className="flex flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif-luxury text-lg font-semibold leading-snug text-[#292421]">
                            {item.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.key)}
                            aria-label={`Remove ${item.name}`}
                            className="cursor-pointer rounded-full p-1 text-[#5C524B] transition-colors hover:bg-[#E8DCD1] hover:text-[#7A2030]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <p className="mt-0.5 text-xs text-[#5C524B]">
                          {[item.selectedColor, item.selectedSize]
                            .filter(Boolean)
                            .join(' · ') || item.category}
                        </p>

                        <div className="mt-auto flex items-center justify-between pt-3">
                          <div className="inline-flex items-center rounded-full border border-[#E8DCD1] bg-[#FAF2E6]">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.key, -1)}
                              aria-label="Decrease item quantity"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#292421] hover:bg-[#E8DCD1]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-semibold tabular-nums text-[#292421]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={item.quantity >= item.maxStock}
                              onClick={() => onUpdateQuantity(item.key, 1)}
                              aria-label="Increase item quantity"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#292421] hover:bg-[#E8DCD1] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <span className="text-sm font-semibold tabular-nums text-[#292421]">
                            {formatPrice(item.unitPriceCents * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-[#E8DCD1] bg-[#FAF2E6] px-6 py-5">
                <div className="space-y-1.5 text-sm tabular-nums">
                  <div className="flex justify-between text-[#5C524B]">
                    <span>Subtotal</span>
                    <span>{formatPrice(subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-[#5C524B]">
                    <span>Insured Courier</span>
                    <span>
                      {shippingCents === 0 ? 'Complimentary' : formatPrice(shippingCents)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#E8DCD1] pt-2.5 text-base font-semibold text-[#292421]">
                    <span>Total</span>
                    <span>{formatPrice(totalCents)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="mt-4 inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-full bg-[#4A1830] px-6 text-sm font-semibold text-[#FFF9F1] transition-colors hover:bg-[#361022]"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
};
