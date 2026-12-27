import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Minus,
  Package,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  ORDER_STATUSES,
  STUDIO_IMAGE_PRESETS,
  formatPrice,
  type Order,
  type Product,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface AdminDashboardProps {
  products: Product[];
  onProductsChanged: () => Promise<void>;
  onReturnToStore: () => void;
  onNotify: (message: string, type: 'success' | 'error') => void;
}

interface ProductFormState {
  id?: number;
  sku: string;
  name: string;
  category: string;
  collection: string;
  description: string;
  originalPriceDollars: string;
  priceDollars: string;
  imageUrl: string;
  stock: string;
  colorsText: string;
  sizesText: string;
  material: string;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
}

const EMPTY_FORM: ProductFormState = {
  sku: '',
  name: '',
  category: 'Leather Goods',
  collection: 'Featured',
  description: '',
  originalPriceDollars: '',
  priceDollars: '',
  imageUrl: STUDIO_IMAGE_PRESETS[0].url,
  stock: '10',
  colorsText: 'Royal Burgundy, Dark Espresso',
  sizesText: 'Standard',
  material: '',
  isFeatured: true,
  isNewArrival: true,
  isBestSeller: false,
};

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  products,
  onProductsChanged,
  onReturnToStore,
  onNotify,
}) => {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [pinConfigured, setPinConfigured] = useState<boolean | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const [activeTab, setActiveTab] = useState<'products' | 'orders'>('products');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [busyProductId, setBusyProductId] = useState<number | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);

  const isAdmin = Boolean(adminToken);

  const adminFetch = useCallback(
    async (input: string, init: RequestInit = {}) => {
      if (!adminToken) {
        throw new Error('Admin session expired. Please enter your password again.');
      }
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${adminToken}`);
      if (typeof init.body === 'string' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const response = await fetch(input, { ...init, headers });
      if (response.status === 401) {
        setAdminToken(null);
        setOrders([]);
        setPinError('Your admin session expired. Please enter your password again.');
      }
      return response;
    },
    [adminToken],
  );

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Status error'))))
      .then((data: { configured?: boolean }) => {
        if (active) setPinConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (active) setPinConfigured(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchOrders = useCallback(async () => {
    if (!adminToken) return;
    setOrdersLoading(true);
    try {
      const response = await adminFetch('/api/admin/orders');
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to load orders.');
      }
      setOrders(data.orders ?? []);
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Unable to load orders.',
        'error',
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [adminToken, adminFetch, onNotify]);

  useEffect(() => {
    if (isAdmin) {
      fetchOrders();
    }
  }, [isAdmin, fetchOrders]);

  useEffect(() => {
    if (!formOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFormOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [formOpen]);

  const handleUnlockSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPinError(null);
    const trimmed = pinInput.trim();
    if (!trimmed) {
      setPinError('Please enter your admin password.');
      return;
    }

    if (pinConfigured === false && trimmed !== confirmPinInput.trim()) {
      setPinError('The two passcodes do not match.');
      return;
    }

    setUnlocking(true);
    try {
      const endpoint =
        pinConfigured === false ? '/api/admin/setup-pin' : '/api/admin/unlock';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: trimmed }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Incorrect password.');
      }
      setPinConfigured(true);
      setAdminToken(data.token as string);
      setPinInput('');
      setConfirmPinInput('');
      setPinError(null);
      onNotify('Admin dashboard unlocked.', 'success');
    } catch (error) {
      setPinError(
        error instanceof Error ? error.message : 'Unable to unlock admin dashboard.',
      );
    } finally {
      setUnlocking(false);
    }
  };

  const handleLockAdmin = () => {
    setAdminToken(null);
    setOrders([]);
    setPinInput('');
    setPinError(null);
    setFormOpen(false);
    onNotify('Admin panel locked.', 'success');
  };

  const openNewProductForm = () => {
    setForm({
      ...EMPTY_FORM,
      sku: `AY-${Math.floor(1100 + Math.random() * 8800)}`,
    });
    setFormOpen(true);
  };

  const openEditProductForm = (product: Product) => {
    setForm({
      id: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      collection: product.collection,
      description: product.description,
      originalPriceDollars: String(product.originalPriceCents / 100),
      priceDollars: String(product.priceCents / 100),
      imageUrl: product.imageUrl,
      stock: String(product.stock),
      colorsText: product.colors.join(', '),
      sizesText: product.sizes.join(', '),
      material: product.material,
      isFeatured: product.isFeatured,
      isNewArrival: product.isNewArrival,
      isBestSeller: product.isBestSeller,
    });
    setFormOpen(true);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Please select a valid image file (PNG, JPG, or WebP).', 'error');
      return;
    }
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      onNotify('Image uploaded and ready to save.', 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Unable to process image.',
        'error',
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    const priceCents = Math.round(Number(form.priceDollars) * 100);
    const originalPriceCents = Math.round(
      Number(form.originalPriceDollars || form.priceDollars) * 100,
    );
    const stock = Math.max(0, Math.floor(Number(form.stock)));

    if (!Number.isFinite(priceCents) || priceCents < 100) {
      onNotify('Please enter a valid selling price (at least ₹1).', 'error');
      return;
    }
    if (!Number.isFinite(originalPriceCents) || originalPriceCents < 100) {
      onNotify('Please enter a valid original price.', 'error');
      return;
    }

    const payload = {
      sku: form.sku.trim().toUpperCase(),
      name: form.name.trim(),
      category: form.category,
      collection: form.collection,
      description: form.description.trim(),
      originalPriceCents,
      priceCents,
      imageUrl: form.imageUrl.trim(),
      stock,
      colors: form.colorsText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      sizes: form.sizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      material: form.material.trim(),
      specifications: form.material.trim()
        ? [{ label: 'Primary Material', value: form.material.trim() }]
        : [],
      isFeatured: form.isFeatured,
      isNewArrival: form.isNewArrival,
      isBestSeller: form.isBestSeller,
    };

    setSavingProduct(true);
    try {
      const endpoint = form.id
        ? `/api/admin/products/${form.id}`
        : '/api/admin/products';
      const method = form.id ? 'PUT' : 'POST';
      const response = await adminFetch(endpoint, {
        method,
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not save product.');
      }
      await onProductsChanged();
      setFormOpen(false);
      onNotify(
        form.id ? 'Product updated in catalog.' : 'New product added to storefront.',
        'success',
      );
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Unable to save product.',
        'error',
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickStockAdjust = async (product: Product, delta: number) => {
    const nextStock = Math.max(0, product.stock + delta);
    if (nextStock === product.stock) return;
    setBusyProductId(product.id);
    try {
      const response = await adminFetch(`/api/admin/products/${product.id}`, {
        method: 'PUT',
        body: JSON.stringify({ stock: nextStock }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not update stock.');
      }
      await onProductsChanged();
      onNotify(`Stock updated for ${product.name} (${nextStock}).`, 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Stock update failed.',
        'error',
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setBusyProductId(product.id);
    try {
      const response = await adminFetch(`/api/admin/products/${product.id}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not delete product.');
      }
      setPendingDeleteId(null);
      await onProductsChanged();
      onNotify(`${product.name} removed from catalog.`, 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Delete failed.',
        'error',
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleOrderStatusChange = async (orderId: number, status: string) => {
    setBusyOrderId(orderId);
    try {
      const response = await adminFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not update order status.');
      }
      setOrders((prev) =>
        prev.map((order) => (order.id === orderId ? { ...order, status } : order)),
      );
      onNotify(`Order status updated to ${status}.`, 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Status update failed.',
        'error',
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  if (pinConfigured === null) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-4xl items-center justify-center px-4 py-16">
        <div className="flex items-center gap-3 text-sm text-[#5C524B]">
          <Loader2 className="h-5 w-5 animate-spin text-[#4A1830]" />
          Loading owner console...
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    const isSetupMode = pinConfigured === false;
    return (
      <main className="mx-auto flex min-h-[72vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
        <form
          onSubmit={handleUnlockSubmit}
          className="w-full rounded-3xl border border-[#E8DCD1] bg-[#FAF2E6] p-8 sm:p-10"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#4A1830] text-[#D8B98A]">
            <Lock className="h-6 w-6 stroke-[1.6]" />
          </div>
          <h1 className="mt-5 font-serif-luxury text-3xl font-semibold text-[#292421]">
            {isSetupMode ? 'Set Admin Password' : 'Owner Admin Access'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5C524B]">
            {isSetupMode
              ? 'Create your private admin password to protect products, stock, and customer orders.'
              : 'Enter your private admin password to manage AY Sarees and Accessories products and orders.'}
          </p>

          <div className="mt-6 space-y-3 text-left">
            <div>
              <label
                htmlFor="admin-pin-input"
                className="mb-1 block text-xs font-medium text-[#292421]"
              >
                {isSetupMode ? 'New Admin Password / PIN' : 'Admin Password / PIN'}
              </label>
              <div className="relative">
                <input
                  id="admin-pin-input"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="current-password"
                  autoFocus
                  required
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  placeholder="Enter password"
                  className="h-12 w-full rounded-xl border border-[#E8DCD1] bg-[#FFF9F1] pl-4 pr-11 text-base tracking-widest text-[#292421] focus:border-[#4A1830] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1.5 text-[#5C524B] hover:text-[#4A1830]"
                >
                  {showPin ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {isSetupMode && (
              <div>
                <label
                  htmlFor="admin-pin-confirm"
                  className="mb-1 block text-xs font-medium text-[#292421]"
                >
                  Confirm Password / PIN
                </label>
                <input
                  id="admin-pin-confirm"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  required
                  value={confirmPinInput}
                  onChange={(e) => {
                    setConfirmPinInput(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  placeholder="Re-enter password"
                  className="h-12 w-full rounded-xl border border-[#E8DCD1] bg-[#FFF9F1] px-4 text-base tracking-widest text-[#292421] focus:border-[#4A1830] focus:outline-none"
                />
              </div>
            )}

            {pinError && (
              <p
                role="alert"
                className="rounded-xl bg-[#7A2030]/10 px-3.5 py-2 text-xs font-medium text-[#7A2030]"
              >
                {pinError}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="submit"
              disabled={unlocking}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#4A1830] px-6 text-sm font-semibold text-[#FFF9F1] transition-colors hover:bg-[#361022] disabled:opacity-55"
            >
              {unlocking && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSetupMode ? 'Save & Open Admin Panel' : 'Unlock Admin Panel'}
            </button>
            <button
              type="button"
              onClick={onReturnToStore}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#E8DCD1] bg-[#FFF9F1] px-6 text-xs font-semibold text-[#292421] transition-colors hover:border-[#4A1830] hover:text-[#4A1830]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Storefront
            </button>
          </div>
        </form>
      </main>
    );
  }

  const totalRevenueCents = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalCents, 0);
  const lowStockCount = products.filter((p) => p.stock <= 8).length;

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header row */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E8DCD1] pb-6 sm:flex-row sm:items-end">
        <div>
          <button
            type="button"
            onClick={onReturnToStore}
            className="mb-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#4A1830] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Storefront
          </button>
          <h1 className="font-serif-luxury text-4xl font-semibold text-[#292421]">
            Atelier Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#5C524B]">
            AY Sarees and Accessories · Protected owner session
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openNewProductForm}
            className="inline-flex h-11 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-[#4A1830] px-5 text-xs font-semibold text-[#FFF9F1] transition-colors hover:bg-[#361022]"
          >
            <Plus className="h-4 w-4 text-[#D8B98A]" />
            Add New Product
          </button>
          <button
            type="button"
            onClick={handleLockAdmin}
            className="inline-flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E8DCD1] bg-[#FAF2E6] px-4 text-xs font-semibold text-[#292421] transition-colors hover:border-[#4A1830]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Lock Admin
          </button>
        </div>
      </div>

      {/* KPI overview strip */}
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-5">
          <p className="text-xs font-medium text-[#5C524B]">Order Revenue</p>
          <p className="mt-2 font-serif-luxury text-3xl font-semibold tabular-nums text-[#292421]">
            {formatPrice(totalRevenueCents)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-5">
          <p className="text-xs font-medium text-[#5C524B]">Total Orders</p>
          <p className="mt-2 font-serif-luxury text-3xl font-semibold tabular-nums text-[#292421]">
            {orders.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-5">
          <p className="text-xs font-medium text-[#5C524B]">Catalog Pieces</p>
          <p className="mt-2 font-serif-luxury text-3xl font-semibold tabular-nums text-[#292421]">
            {products.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-5">
          <p className="text-xs font-medium text-[#5C524B]">Low Stock (≤ 8)</p>
          <p className="mt-2 font-serif-luxury text-3xl font-semibold tabular-nums text-[#4A1830]">
            {lowStockCount}
          </p>
        </div>
      </div>

      {/* Workspace tabs */}
      <div className="mt-8 inline-flex rounded-full border border-[#E8DCD1] bg-[#FAF2E6] p-1">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'products'
              ? 'bg-[#4A1830] text-[#FFF9F1]'
              : 'text-[#5C524B] hover:text-[#292421]'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          Products & Inventory ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'orders'
              ? 'bg-[#4A1830] text-[#FFF9F1]'
              : 'text-[#5C524B] hover:text-[#292421]'
          }`}
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          Customer Orders ({orders.length})
        </button>
      </div>

      {/* Products tab */}
      {activeTab === 'products' && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-[#E8DCD1] bg-[#FFF9F1]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-[#E8DCD1] bg-[#FAF2E6] text-xs font-semibold text-[#5C524B]">
                <tr>
                  <th className="px-5 py-3.5">Product</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Pricing</th>
                  <th className="px-4 py-3.5">Stock</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DCD1]">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-[#FAF2E6]/50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-16 shrink-0 overflow-hidden rounded-lg border border-[#E8DCD1]">
                          <ProductVisual
                            src={product.imageUrl}
                            alt={product.name}
                            sku={product.sku}
                            aspectClass="aspect-[4/3]"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-serif-luxury text-lg font-semibold leading-snug text-[#292421]">
                            {product.name}
                          </div>
                          <div className="font-mono text-[11px] text-[#5C524B]">
                            {product.sku}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs text-[#5C524B]">
                      {product.category}
                    </td>
                    <td className="px-4 py-4 tabular-nums">
                      <div className="font-semibold text-[#292421]">
                        {formatPrice(product.priceCents)}
                      </div>
                      {product.originalPriceCents > product.priceCents && (
                        <div className="text-xs text-[#5C524B] line-through">
                          {formatPrice(product.originalPriceCents)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <div className="inline-flex items-center gap-1 rounded-full border border-[#E8DCD1] bg-[#FAF2E6] px-1 py-0.5">
                        <button
                          type="button"
                          disabled={busyProductId === product.id || product.stock <= 0}
                          onClick={() => handleQuickStockAdjust(product, -1)}
                          aria-label={`Decrease stock for ${product.name}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#292421] hover:bg-[#E8DCD1] disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-8 text-center text-xs font-semibold tabular-nums text-[#292421]">
                          {product.stock}
                        </span>
                        <button
                          type="button"
                          disabled={busyProductId === product.id}
                          onClick={() => handleQuickStockAdjust(product, 1)}
                          aria-label={`Increase stock for ${product.name}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#292421] hover:bg-[#E8DCD1] disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {pendingDeleteId === product.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyProductId === product.id}
                            onClick={() => handleDeleteProduct(product)}
                            className="cursor-pointer rounded-full bg-[#7A2030] px-3 py-1.5 text-xs font-semibold text-[#FFF9F1]"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="cursor-pointer rounded-full border border-[#E8DCD1] bg-[#FAF2E6] px-3 py-1.5 text-xs font-medium text-[#292421]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProductForm(product)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-1.5 text-xs font-medium text-[#292421] transition-colors hover:border-[#4A1830] hover:text-[#4A1830]"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(product.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-1.5 text-xs font-medium text-[#7A2030] transition-colors hover:border-[#7A2030]"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Orders tab */}
      {activeTab === 'orders' && (
        <div className="mt-6 space-y-4">
          {ordersLoading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-[#5C524B]">
              <Loader2 className="h-4 w-4 animate-spin text-[#4A1830]" />
              Loading client orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-10 text-center text-sm text-[#5C524B]">
              No customer orders have been placed yet.
            </div>
          ) : (
            orders.map((order) => (
              <article
                key={order.id}
                className="rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-6"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-[#E8DCD1] pb-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C524B]">
                      <span className="font-mono font-semibold text-[#4A1830]">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(order.createdAt).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{order.paymentMethod}</span>
                    </div>
                    <h3 className="mt-1 font-serif-luxury text-2xl font-semibold text-[#292421]">
                      {order.customerName}
                    </h3>
                    <p className="text-xs text-[#5C524B]">
                      {order.customerEmail} · {order.customerPhone} ·{' '}
                      {order.shippingAddress}, {order.city} {order.postalCode}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right tabular-nums">
                      <span className="block text-[11px] text-[#5C524B]">
                        Order Total
                      </span>
                      <span className="text-lg font-semibold text-[#292421]">
                        {formatPrice(order.totalCents)}
                      </span>
                    </div>

                    <select
                      aria-label={`Update status for order ${order.orderNumber}`}
                      disabled={busyOrderId === order.id}
                      value={order.status}
                      onChange={(e) =>
                        handleOrderStatusChange(order.id, e.target.value)
                      }
                      className="cursor-pointer rounded-full border border-[#4A1830]/25 bg-[#FFF9F1] px-4 py-2 text-xs font-semibold text-[#4A1830] focus:border-[#4A1830] focus:outline-none disabled:opacity-50"
                    >
                      {ORDER_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-4 divide-y divide-[#E8DCD1]/70">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-[#292421]">
                          {item.productName}
                        </span>
                        <span className="ml-2 font-mono text-[11px] text-[#5C524B]">
                          × {item.quantity}
                        </span>
                        <p className="text-xs text-[#5C524B]">
                          {[item.selectedColor, item.selectedSize]
                            .filter(Boolean)
                            .join(' · ') || item.productSku}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums text-[#292421]">
                        {formatPrice(item.unitPriceCents * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#292421]/65 p-4 backdrop-blur-xs sm:items-center animate-backdrop-in"
          role="dialog"
          aria-modal="true"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="my-4 w-full max-w-2xl overflow-hidden rounded-3xl border border-[#E8DCD1] bg-[#FFF9F1] shadow-2xl animate-panel-in"
          >
            <div className="flex items-center justify-between border-b border-[#E8DCD1] bg-[#FAF2E6] px-6 py-4">
              <h2 className="font-serif-luxury text-2xl font-semibold text-[#292421]">
                {form.id ? 'Edit Product Details' : 'Add New Creation'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="cursor-pointer rounded-full p-1.5 text-[#292421] hover:bg-[#E8DCD1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[72vh] space-y-4 overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Velvet Evening Clutch"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Product ID / SKU
                  </label>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="MA-1025"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 font-mono text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Original Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={form.originalPriceDollars}
                    onChange={(e) =>
                      setForm({ ...form, originalPriceDollars: e.target.value })
                    }
                    placeholder="1250"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm tabular-nums text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Selling Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={form.priceDollars}
                    onChange={(e) => setForm({ ...form, priceDollars: e.target.value })}
                    placeholder="980"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm tabular-nums text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Stock Quantity
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm tabular-nums text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Material
                  </label>
                  <input
                    type="text"
                    value={form.material}
                    onChange={(e) => setForm({ ...form, material: e.target.value })}
                    placeholder="Italian Velvet & 18k Brass"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#292421]">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe craftsmanship, origin, and signature details..."
                  className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Colors (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.colorsText}
                    onChange={(e) => setForm({ ...form, colorsText: e.target.value })}
                    placeholder="Royal Burgundy, Champagne Gold"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#292421]">
                    Sizes (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.sizesText}
                    onChange={(e) => setForm({ ...form, sizesText: e.target.value })}
                    placeholder="Small, Medium, Large"
                    className="w-full rounded-xl border border-[#E8DCD1] bg-[#FAF2E6] px-3.5 py-2.5 text-sm text-[#292421] focus:border-[#4A1830] focus:outline-none"
                  />
                </div>
              </div>

              {/* Image URL / Upload / Studio Preset */}
              <div className="rounded-2xl border border-[#E8DCD1] bg-[#FAF2E6] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#292421]">
                    Product Image
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#4A1830]/25 bg-[#FFF9F1] px-3.5 py-1.5 text-xs font-medium text-[#4A1830] hover:border-[#4A1830]">
                    {uploadingImage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Upload Image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="Paste direct image URL (.jpg/.png/.webp) or click Upload Image"
                  className="mt-2.5 w-full rounded-xl border border-[#E8DCD1] bg-[#FFF9F1] px-3.5 py-2 text-xs text-[#292421] focus:border-[#4A1830] focus:outline-none"
                />

                {/(share\.google|drive\.google\.com|photos\.app\.goo\.gl)/i.test(
                  form.imageUrl,
                ) && (
                  <p className="mt-2 rounded-lg bg-[#7A2030]/10 px-3 py-2 text-[11px] font-medium text-[#7A2030]">
                    This link opens a webpage rather than a direct image file, so it
                    won&apos;t display on the store. Please use the Upload Image button
                    above to attach the photo directly from your device.
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {STUDIO_IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setForm({ ...form, imageUrl: preset.url })}
                      className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                        form.imageUrl === preset.url
                          ? 'border-[#4A1830] bg-[#4A1830] text-[#FFF9F1]'
                          : 'border-[#E8DCD1] bg-[#FFF9F1] text-[#5C524B] hover:border-[#D8B98A]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="mt-3 w-36 overflow-hidden rounded-xl border border-[#E8DCD1]">
                  <ProductVisual
                    src={form.imageUrl}
                    alt={form.name || 'Preview'}
                    sku={form.sku}
                    aspectClass="aspect-[4/3]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-[#292421]">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) =>
                      setForm({ ...form, isFeatured: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#4A1830]"
                  />
                  Featured
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isNewArrival}
                    onChange={(e) =>
                      setForm({ ...form, isNewArrival: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#4A1830]"
                  />
                  New Arrival
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isBestSeller}
                    onChange={(e) =>
                      setForm({ ...form, isBestSeller: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#4A1830]"
                  />
                  Best Seller
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#E8DCD1] bg-[#FAF2E6] px-6 py-4">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="cursor-pointer rounded-full border border-[#E8DCD1] bg-[#FFF9F1] px-5 py-2.5 text-xs font-semibold text-[#292421]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#4A1830] px-6 py-2.5 text-xs font-semibold text-[#FFF9F1] transition-colors hover:bg-[#361022] disabled:opacity-55"
              >
                {savingProduct && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {form.id ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};
