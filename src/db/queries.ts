import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  orderItems,
  orders,
  products,
  reviews,
  users,
  wishlistItems,
  type ProductSpecification,
} from './schema.ts';

const DEFAULT_OWNER_EMAILS = [
  'chandanegauri8275@gmail.com',
  'chandane7150@gmail.com',
];

function isOwnerEmail(email: string): boolean {
  const configured = process.env['ADMIN_EMAIL']?.trim().toLowerCase();
  if (configured && configured.length > 0 && email === configured) {
    return true;
  }
  return DEFAULT_OWNER_EMAILS.includes(email);
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName: string | null = null,
) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const isOwner = isOwnerEmail(normalizedEmail);

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const nextRole =
        isOwner || existing[0].role === 'admin' ? 'admin' : 'customer';
      if (
        existing[0].email !== normalizedEmail ||
        existing[0].role !== nextRole ||
        (displayName && existing[0].displayName !== displayName)
      ) {
        const [updated] = await db
          .update(users)
          .set({
            email: normalizedEmail,
            displayName: displayName ?? existing[0].displayName,
            role: nextRole,
          })
          .where(eq(users.uid, uid))
          .returning();
        return updated;
      }
      return existing[0];
    }

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName,
        role: isOwner ? 'admin' : 'customer',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          displayName: displayName ?? sql`${users.displayName}`,
        },
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Account synchronization failed. Please try again.', {
      cause: error,
    });
  }
}

export interface ProductQueryFilters {
  category?: string;
  search?: string;
  collection?: string;
  sort?: string;
}

export async function listProducts(filters: ProductQueryFilters = {}) {
  try {
    const conditions = [];

    if (filters.category && filters.category !== 'All') {
      conditions.push(eq(products.category, filters.category));
    }

    if (filters.collection && filters.collection !== 'all') {
      if (filters.collection === 'featured') {
        conditions.push(eq(products.isFeatured, true));
      } else if (filters.collection === 'new') {
        conditions.push(eq(products.isNewArrival, true));
      } else if (filters.collection === 'bestsellers') {
        conditions.push(eq(products.isBestSeller, true));
      }
    }

    if (filters.search && filters.search.trim().length > 0) {
      const term = `%${filters.search.trim()}%`;
      conditions.push(
        or(
          ilike(products.name, term),
          ilike(products.sku, term),
          ilike(products.category, term),
          ilike(products.description, term),
          ilike(products.material, term),
        ),
      );
    }

    let orderExpr;
    switch (filters.sort) {
      case 'price_asc':
        orderExpr = products.priceCents;
        break;
      case 'price_desc':
        orderExpr = desc(products.priceCents);
        break;
      case 'rating':
        orderExpr = desc(products.ratingTenths);
        break;
      case 'newest':
        orderExpr = desc(products.createdAt);
        break;
      default:
        orderExpr = desc(products.isFeatured);
        break;
    }

    const query = db
      .select()
      .from(products)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(orderExpr, desc(products.id));

    return await query;
  } catch (error) {
    console.error('Database listProducts failed:', error);
    throw new Error('Unable to load the collection right now.', { cause: error });
  }
}

export async function getProductById(productId: number) {
  try {
    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);

    if (!product) {
      return null;
    }

    const productReviews = await db
      .select()
      .from(reviews)
      .where(eq(reviews.productId, productId))
      .orderBy(desc(reviews.createdAt));

    return {
      ...product,
      reviews: productReviews,
    };
  } catch (error) {
    console.error('Database getProductById failed:', error);
    throw new Error('Unable to load product details.', { cause: error });
  }
}

export async function addProductReview(input: {
  productId: number;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(reviews)
        .values({
          productId: input.productId,
          authorName: input.authorName,
          rating: input.rating,
          title: input.title,
          comment: input.comment,
          verifiedPurchase: true,
        })
        .returning();

      const stats = await tx
        .select({
          count: sql<number>`count(*)::int`,
          avgRating: sql<number>`coalesce(avg(${reviews.rating}), 5)::float`,
        })
        .from(reviews)
        .where(eq(reviews.productId, input.productId));

      const reviewCount = stats[0]?.count ?? 1;
      const ratingTenths = Math.round((stats[0]?.avgRating ?? input.rating) * 10);

      await tx
        .update(products)
        .set({
          reviewCount,
          ratingTenths,
          updatedAt: new Date(),
        })
        .where(eq(products.id, input.productId));

      return inserted;
    });
  } catch (error) {
    console.error('Database addProductReview failed:', error);
    throw new Error('Could not save your review.', { cause: error });
  }
}

export interface UpsertProductInput {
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
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
}

export async function createProduct(input: UpsertProductInput) {
  try {
    const [created] = await db
      .insert(products)
      .values({
        ...input,
        ratingTenths: 50,
        reviewCount: 0,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database createProduct failed:', error);
    const pgErr = error as { code?: string };
    if (pgErr.code === '23505') {
      throw new Error('A product with that Product ID / SKU already exists.', {
        cause: error,
      });
    }
    throw new Error('Unable to create product.', { cause: error });
  }
}

export async function updateProduct(
  productId: number,
  input: Partial<UpsertProductInput>,
) {
  try {
    const [updated] = await db
      .update(products)
      .set({
        ...input,
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Database updateProduct failed:', error);
    const pgErr = error as { code?: string };
    if (pgErr.code === '23505') {
      throw new Error('That Product ID / SKU is already assigned to another item.', {
        cause: error,
      });
    }
    throw new Error('Unable to update product.', { cause: error });
  }
}

export async function deleteProduct(productId: number) {
  try {
    const [deleted] = await db
      .delete(products)
      .where(eq(products.id, productId))
      .returning();
    return deleted ?? null;
  } catch (error) {
    console.error('Database deleteProduct failed:', error);
    throw new Error('Unable to delete product.', { cause: error });
  }
}

export async function getWishlistProductIds(userId: number): Promise<number[]> {
  try {
    const rows = await db
      .select({ productId: wishlistItems.productId })
      .from(wishlistItems)
      .where(eq(wishlistItems.userId, userId));
    return rows.map((r) => r.productId);
  } catch (error) {
    console.error('Database getWishlistProductIds failed:', error);
    throw new Error('Unable to load wishlist.', { cause: error });
  }
}

export async function toggleWishlistItem(
  userId: number,
  productId: number,
): Promise<{ saved: boolean }> {
  try {
    const existing = await db
      .select({ id: wishlistItems.id })
      .from(wishlistItems)
      .where(
        and(
          eq(wishlistItems.userId, userId),
          eq(wishlistItems.productId, productId),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .delete(wishlistItems)
        .where(eq(wishlistItems.id, existing[0].id));
      return { saved: false };
    }

    await db.insert(wishlistItems).values({ userId, productId });
    return { saved: true };
  } catch (error) {
    console.error('Database toggleWishlistItem failed:', error);
    throw new Error('Unable to update wishlist.', { cause: error });
  }
}

export interface CreateOrderInput {
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: 'Card' | 'Cash on Delivery';
  items: Array<{
    productId: number;
    quantity: number;
    selectedColor: string;
    selectedSize: string;
  }>;
}

export async function createOrder(input: CreateOrderInput) {
  try {
    return await db.transaction(async (tx) => {
      const requestedIds = [...new Set(input.items.map((item) => item.productId))];
      const dbProducts = await tx
        .select()
        .from(products)
        .where(inArray(products.id, requestedIds));

      const productMap = new Map(dbProducts.map((p) => [p.id, p]));

      let subtotalCents = 0;
      const lineItemsToInsert: Array<{
        productId: number;
        productName: string;
        productSku: string;
        imageUrl: string;
        selectedColor: string;
        selectedSize: string;
        unitPriceCents: number;
        quantity: number;
      }> = [];

      for (const item of input.items) {
        const product = productMap.get(item.productId);
        if (!product) {
          throw new Error('One of the selected items is no longer available.');
        }
        if (product.stock < item.quantity) {
          throw new Error(
            `Only ${product.stock} left in stock for ${product.name}.`,
          );
        }
        subtotalCents += product.priceCents * item.quantity;
        lineItemsToInsert.push({
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          imageUrl: product.imageUrl,
          selectedColor: item.selectedColor,
          selectedSize: item.selectedSize,
          unitPriceCents: product.priceCents,
          quantity: item.quantity,
        });
      }

      // Complimentary express courier over $500
      const shippingCents = subtotalCents >= 50000 ? 0 : 2500;
      const totalCents = subtotalCents + shippingCents;
      const orderNumber = `AY-${Date.now().toString().slice(-5)}${Math.floor(10 + Math.random() * 90)}`;

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: input.userId,
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          customerPhone: input.customerPhone,
          shippingAddress: input.shippingAddress,
          city: input.city,
          postalCode: input.postalCode,
          paymentMethod: input.paymentMethod,
          status: 'Confirmed',
          subtotalCents,
          shippingCents,
          totalCents,
        })
        .returning();

      const insertedItems = [];
      for (const line of lineItemsToInsert) {
        const [insertedItem] = await tx
          .insert(orderItems)
          .values({
            orderId: order.id,
            ...line,
          })
          .returning();
        insertedItems.push(insertedItem);

        // Decrement stock safely
        await tx
          .update(products)
          .set({
            stock: sql`GREATEST(${products.stock} - ${line.quantity}, 0)`,
            updatedAt: new Date(),
          })
          .where(eq(products.id, line.productId));
      }

      return {
        ...order,
        items: insertedItems,
      };
    });
  } catch (error) {
    console.error('Database createOrder failed:', error);
    if (error instanceof Error && error.message.startsWith('Only ')) {
      throw error;
    }
    if (
      error instanceof Error &&
      error.message.includes('no longer available')
    ) {
      throw error;
    }
    throw new Error('Unable to place order right now. Please try again.', {
      cause: error,
    });
  }
}

export async function listOrders() {
  try {
    const allOrders = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt));

    if (allOrders.length === 0) {
      return [];
    }

    const allItems = await db
      .select()
      .from(orderItems)
      .where(
        inArray(
          orderItems.orderId,
          allOrders.map((o) => o.id),
        ),
      );

    const itemsByOrder = new Map<number, typeof allItems>();
    for (const item of allItems) {
      const existing = itemsByOrder.get(item.orderId) ?? [];
      existing.push(item);
      itemsByOrder.set(item.orderId, existing);
    }

    return allOrders.map((order) => ({
      ...order,
      items: itemsByOrder.get(order.id) ?? [],
    }));
  } catch (error) {
    console.error('Database listOrders failed:', error);
    throw new Error('Unable to load orders.', { cause: error });
  }
}

export async function updateOrderStatus(orderId: number, status: string) {
  try {
    const [updated] = await db
      .update(orders)
      .set({ status, updatedAt: new Date() })
      .where(eq(orders.id, orderId))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Database updateOrderStatus failed:', error);
    throw new Error('Unable to update order status.', { cause: error });
  }
}
