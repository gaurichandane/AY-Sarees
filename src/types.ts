export interface ProductSpecification {
  label: string;
  value: string;
}

export interface ProductReview {
  id: number;
  productId: number;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  collection: string;
  description: string;
  originalPriceCents: number;
  priceCents: number;
  imageUrl: string;
  stock: number;
  colors: string[];
  sizes: string[];
  material: string;
  specifications: ProductSpecification[];
  ratingTenths: number;
  reviewCount: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  createdAt?: string;
  updatedAt?: string;
  reviews?: ProductReview[];
}

export interface CartItem {
  key: string;
  productId: number;
  sku: string;
  name: string;
  category: string;
  imageUrl: string;
  unitPriceCents: number;
  originalPriceCents: number;
  quantity: number;
  selectedColor: string;
  selectedSize: string;
  maxStock: number;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number | null;
  productName: string;
  productSku: string;
  imageUrl: string;
  selectedColor: string;
  selectedSize: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: string;
  status: string;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface AuthUserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'admin' | 'customer';
}

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function getDiscountPercent(originalCents: number, sellingCents: number): number {
  if (originalCents <= sellingCents || originalCents <= 0) return 0;
  return Math.round(((originalCents - sellingCents) / originalCents) * 100);
}

export function getCartItemKey(productId: number, color: string, size: string): string {
  return `${productId}::${color.trim().toLowerCase()}::${size.trim().toLowerCase()}`;
}

export const CATEGORIES = [
  'All',
  'Leather Goods',
  'Timepieces',
  'Silk & Accessories',
  'Haute Fragrance',
  'Fine Jewelry',
  'Bespoke Gifts',
] as const;

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Shipped',
  'Delivered',
  'Cancelled',
] as const;

export const HERO_CAMPAIGN_IMAGE =
  '/src/assets/images/hero_royal_campaign_1797870280472.jpg';

export const STUDIO_IMAGE_PRESETS = [
  {
    label: 'Burgundy Tote',
    url: '/src/assets/images/product_burgundy_tote_1797870280376.jpg',
  },
  {
    label: 'Gold Chronograph',
    url: '/src/assets/images/product_gold_chronograph_1797870281983.jpg',
  },
  {
    label: 'Silk Scarf',
    url: '/src/assets/images/product_silk_scarf_1797870282920.jpg',
  },
  {
    label: 'Oud Parfum',
    url: '/src/assets/images/product_oud_parfum_1797870283129.jpg',
  },
  {
    label: 'Pearl Necklace',
    url: '/src/assets/images/product_pearl_necklace_1797870281602.jpg',
  },
  {
    label: 'Atelier Crest (SVG)',
    url: '',
  },
] as const;
