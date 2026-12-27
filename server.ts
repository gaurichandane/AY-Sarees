import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  addProductReview,
  createOrder,
  createProduct,
  deleteProduct,
  getProductById,
  getWishlistProductIds,
  listOrders,
  listProducts,
  toggleWishlistItem,
  updateOrderStatus,
  updateProduct,
} from './src/db/queries.ts';
import { ensureDatabaseSeeded } from './src/db/seed.ts';
import {
  claimInitialAdminPin,
  clearFailedAttempts,
  isAdminPinConfigured,
  isRateLimited,
  issueAdminSessionToken,
  recordFailedAttempt,
  verifyAdminPin,
} from './src/lib/admin-auth.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed === '') return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return true;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 2_200_000;
  }
  return false;
}

const specSchema = z.object({
  label: z.string().trim().min(1).max(60),
  value: z.string().trim().min(1).max(160),
});

const productPayloadSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(140),
  category: z.string().trim().min(2).max(60),
  collection: z.string().trim().min(2).max(40).default('Featured'),
  description: z.string().trim().min(10).max(2000),
  originalPriceCents: z.number().int().min(100).max(100_000_000),
  priceCents: z.number().int().min(100).max(100_000_000),
  imageUrl: z
    .string()
    .trim()
    .refine(isSafeImageUrl, 'Invalid or unsupported image URL/format.'),
  stock: z.number().int().min(0).max(100_000),
  colors: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  sizes: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  material: z.string().trim().max(160).default(''),
  specifications: z.array(specSchema).max(16).default([]),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
});

const reviewPayloadSchema = z.object({
  authorName: z.string().trim().min(2).max(80),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(120),
  comment: z.string().trim().min(5).max(1200),
});

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerEmail: z.string().trim().email().max(140),
  customerPhone: z.string().trim().min(6).max(40),
  shippingAddress: z.string().trim().min(4).max(240),
  city: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(2).max(24),
  paymentMethod: z.literal('Cash on Delivery').default('Cash on Delivery'),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(25),
        selectedColor: z.string().trim().max(60).default(''),
        selectedSize: z.string().trim().max(60).default(''),
      }),
    )
    .min(1)
    .max(50),
});

const orderStatusSchema = z.object({
  status: z.enum(['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled']),
});

const adminPinSchema = z.object({
  pin: z.string().trim().min(4, 'Passcode must be at least 4 characters.').max(32),
});

function parseId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '3mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/me', requireAuth, (req: AuthRequest, res: Response) => {
    res.json({ user: req.dbUser });
  });

  app.get('/api/products', async (req: Request, res: Response) => {
    try {
      await ensureDatabaseSeeded();
      const category =
        typeof req.query['category'] === 'string'
          ? req.query['category']
          : undefined;
      const search =
        typeof req.query['search'] === 'string'
          ? req.query['search']
          : undefined;
      const collection =
        typeof req.query['collection'] === 'string'
          ? req.query['collection']
          : undefined;
      const sort =
        typeof req.query['sort'] === 'string' ? req.query['sort'] : undefined;

      const rows = await listProducts({ category, search, collection, sort });
      res.json({ products: rows });
    } catch (error) {
      console.error('GET /api/products error:', error);
      const message =
        error instanceof Error ? error.message : 'Unable to load products.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/products/:id', async (req: Request, res: Response) => {
    try {
      await ensureDatabaseSeeded();
      const productId = parseId(req.params['id'] ?? '');
      if (!productId) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const product = await getProductById(productId);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product });
    } catch (error) {
      console.error('GET /api/products/:id error:', error);
      const message =
        error instanceof Error ? error.message : 'Unable to load product.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/products/:id/reviews', async (req: Request, res: Response) => {
    try {
      const productId = parseId(req.params['id'] ?? '');
      if (!productId) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const parsed = reviewPayloadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? 'Invalid review submission.',
        });
        return;
      }

      const existing = await getProductById(productId);
      if (!existing) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      const review = await addProductReview({
        productId,
        ...parsed.data,
      });
      res.status(201).json({ review });
    } catch (error) {
      console.error('POST /api/products/:id/reviews error:', error);
      const message =
        error instanceof Error ? error.message : 'Unable to submit review.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/wishlist', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const productIds = await getWishlistProductIds(req.dbUser!.id);
      res.json({ productIds });
    } catch (error) {
      console.error('GET /api/wishlist error:', error);
      res.status(500).json({ error: 'Unable to load wishlist.' });
    }
  });

  app.post(
    '/api/wishlist/:productId',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const productId = parseId(req.params['productId'] ?? '');
        if (!productId) {
          res.status(400).json({ error: 'Invalid product ID.' });
          return;
        }
        const result = await toggleWishlistItem(req.dbUser!.id, productId);
        res.json(result);
      } catch (error) {
        console.error('POST /api/wishlist/:productId error:', error);
        res.status(500).json({ error: 'Unable to update wishlist.' });
      }
    },
  );

  app.post('/api/orders', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = createOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? 'Please review your order details.',
        });
        return;
      }

      const order = await createOrder({
        userId: req.dbUser?.id ?? null,
        ...parsed.data,
      });

      res.status(201).json({ order });
    } catch (error) {
      console.error('POST /api/orders error:', error);
      const message =
        error instanceof Error ? error.message : 'Unable to place order.';
      const status =
        message.startsWith('Only ') || message.includes('no longer available')
          ? 409
          : 500;
      res.status(status).json({ error: message });
    }
  });

  // Owner Admin Passcode Gate
  app.get('/api/admin/status', async (_req: Request, res: Response) => {
    try {
      const configured = await isAdminPinConfigured();
      res.json({ configured });
    } catch (error) {
      console.error('GET /api/admin/status error:', error);
      res.status(500).json({ error: 'Unable to check admin status.' });
    }
  });

  app.post('/api/admin/setup-pin', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many attempts. Please wait 15 minutes and try again.',
      });
      return;
    }
    try {
      const parsed = adminPinSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? 'Invalid passcode.',
        });
        return;
      }
      const claimed = await claimInitialAdminPin(parsed.data.pin);
      if (!claimed) {
        recordFailedAttempt(clientIp);
        res.status(409).json({
          error: 'An admin passcode is already configured. Please enter it to unlock.',
        });
        return;
      }
      clearFailedAttempts(clientIp);
      const session = issueAdminSessionToken();
      res.status(201).json(session);
    } catch (error) {
      console.error('POST /api/admin/setup-pin error:', error);
      res.status(500).json({ error: 'Unable to save admin passcode.' });
    }
  });

  app.post('/api/admin/unlock', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many incorrect attempts. Please wait 15 minutes and try again.',
      });
      return;
    }
    try {
      const parsed = adminPinSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please enter your admin password / PIN.' });
        return;
      }
      const valid = await verifyAdminPin(parsed.data.pin);
      if (!valid) {
        recordFailedAttempt(clientIp);
        res.status(401).json({ error: 'Incorrect admin password. Please try again.' });
        return;
      }
      clearFailedAttempts(clientIp);
      const session = issueAdminSessionToken();
      res.json(session);
    } catch (error) {
      console.error('POST /api/admin/unlock error:', error);
      res.status(500).json({ error: 'Unable to verify admin password.' });
    }
  });

  // Owner Admin Endpoints (protected by verified server-side Admin PIN session token)
  app.post(
    '/api/admin/products',
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const parsed = productPayloadSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues[0]?.message ?? 'Invalid product fields.',
          });
          return;
        }
        const created = await createProduct(parsed.data);
        res.status(201).json({ product: created });
      } catch (error) {
        console.error('POST /api/admin/products error:', error);
        const message =
          error instanceof Error ? error.message : 'Unable to add product.';
        const status = message.includes('already exists') ? 409 : 500;
        res.status(status).json({ error: message });
      }
    },
  );

  app.put(
    '/api/admin/products/:id',
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const productId = parseId(req.params['id'] ?? '');
        if (!productId) {
          res.status(400).json({ error: 'Invalid product ID.' });
          return;
        }
        const parsed = productPayloadSchema.partial().safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues[0]?.message ?? 'Invalid product updates.',
          });
          return;
        }
        const updated = await updateProduct(productId, parsed.data);
        if (!updated) {
          res.status(404).json({ error: 'Product not found.' });
          return;
        }
        res.json({ product: updated });
      } catch (error) {
        console.error('PUT /api/admin/products/:id error:', error);
        const message =
          error instanceof Error ? error.message : 'Unable to update product.';
        const status = message.includes('already assigned') ? 409 : 500;
        res.status(status).json({ error: message });
      }
    },
  );

  app.delete(
    '/api/admin/products/:id',
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const productId = parseId(req.params['id'] ?? '');
        if (!productId) {
          res.status(400).json({ error: 'Invalid product ID.' });
          return;
        }
        const deleted = await deleteProduct(productId);
        if (!deleted) {
          res.status(404).json({ error: 'Product not found.' });
          return;
        }
        res.json({ deleted: true, id: productId });
      } catch (error) {
        console.error('DELETE /api/admin/products/:id error:', error);
        res.status(500).json({ error: 'Unable to delete product.' });
      }
    },
  );

  app.get(
    '/api/admin/orders',
    requireAdmin,
    async (_req: AuthRequest, res: Response) => {
      try {
        const rows = await listOrders();
        res.json({ orders: rows });
      } catch (error) {
        console.error('GET /api/admin/orders error:', error);
        res.status(500).json({ error: 'Unable to load orders.' });
      }
    },
  );

  app.patch(
    '/api/admin/orders/:id/status',
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const orderId = parseId(req.params['id'] ?? '');
        if (!orderId) {
          res.status(400).json({ error: 'Invalid order ID.' });
          return;
        }
        const parsed = orderStatusSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'Invalid order status.' });
          return;
        }
        const updated = await updateOrderStatus(orderId, parsed.data.status);
        if (!updated) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        res.json({ order: updated });
      } catch (error) {
        console.error('PATCH /api/admin/orders/:id/status error:', error);
        res.status(500).json({ error: 'Unable to update order status.' });
      }
    },
  );

  // Mount frontend (Vite in dev, built dist in prod)
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AY Sarees and Accessories server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
