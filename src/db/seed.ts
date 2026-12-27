import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { orderItems, orders, products, reviews } from './schema.ts';

const INITIAL_PRODUCTS = [
  {
    sku: 'MA-1001',
    name: 'Sovereign Structured Calfskin Tote',
    category: 'Leather Goods',
    collection: 'Featured',
    description:
      'Hand-sculpted in our Florentine workshop from full-grain French bull-calf leather, the Sovereign Tote pairs architectural poise with effortless daily utility. Finished with a brushed champagne-gold turn-lock clasp, hand-painted edge ink, and a supple lambskin-lined interior with dual zippered compartments.',
    originalPriceCents: 245000,
    priceCents: 189000,
    imageUrl: '/src/assets/images/product_burgundy_tote_1797870280376.jpg',
    stock: 14,
    colors: ['Royal Burgundy', 'Dark Espresso', 'Champagne Ivory'],
    sizes: ['Petite', 'Medium', 'Grand'],
    material: 'Full-Grain French Calfskin & Brushed Brass',
    specifications: [
      { label: 'Origin', value: 'Handcrafted in Florence, Italy' },
      { label: 'Dimensions', value: '32 × 23 × 13 cm (Medium)' },
      { label: 'Lining', value: 'Tonal Lambskin Suede' },
      { label: 'Hardware', value: '18k Champagne-Gold Plated Brass' },
      { label: 'Care', value: 'Includes breathable cotton dust bag' },
    ],
    ratingTenths: 49,
    reviewCount: 2,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
  },
  {
    sku: 'MA-1002',
    name: 'Chronographe Impérial 39mm',
    category: 'Timepieces',
    collection: 'Best Sellers',
    description:
      'An heirloom mechanical dress chronograph housed in an ultra-thin 18k champagne-gold case with finely fluted coin-edge bezel. The pearlescent ivory dial features twin recessed registers, applied baton indices, and a sapphire exhibition caseback revealing the hand-decorated automatic calibre.',
    originalPriceCents: 680000,
    priceCents: 549000,
    imageUrl: '/src/assets/images/product_gold_chronograph_1797870281983.jpg',
    stock: 6,
    colors: ['Champagne Gold / Burgundy', 'Champagne Gold / Espresso'],
    sizes: ['39mm', '41mm'],
    material: '18k Champagne Gold & Alligator Leather',
    specifications: [
      { label: 'Movement', value: 'Swiss Automatic Calibre MA-08' },
      { label: 'Power Reserve', value: '62 Hours' },
      { label: 'Crystal', value: 'Domed Anti-Reflective Sapphire' },
      { label: 'Strap', value: 'Hand-Stitched Burgundy Alligator' },
      { label: 'Water Resistance', value: '5 ATM (50 meters)' },
    ],
    ratingTenths: 50,
    reviewCount: 2,
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: true,
  },
  {
    sku: 'MA-1003',
    name: 'Labyrinthe Mulberry Silk Square',
    category: 'Silk & Accessories',
    collection: 'New Arrivals',
    description:
      'Screen-printed across twenty-four separate color passes in Como, Italy, the Labyrinthe scarf celebrates classical architectural motifs rendered in royal burgundy and champagne gold. Cut from heavyweight 18-momme mulberry silk twill with artisan hand-rolled edges.',
    originalPriceCents: 52000,
    priceCents: 44000,
    imageUrl: '/src/assets/images/product_silk_scarf_1797870282920.jpg',
    stock: 22,
    colors: ['Burgundy & Gold', 'Espresso & Ivory'],
    sizes: ['90 × 90 cm', '140 × 140 cm'],
    material: '100% Como Mulberry Silk Twill (18 Momme)',
    specifications: [
      { label: 'Origin', value: 'Woven & Printed in Como, Italy' },
      { label: 'Weight', value: '18-Momme Twill Weave' },
      { label: 'Finishing', value: 'Hand-Rolled & Stitched Hem' },
      { label: 'Presentation', value: 'Embossed Linen Keepsake Box' },
    ],
    ratingTenths: 48,
    reviewCount: 1,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
  },
  {
    sku: 'MA-1004',
    name: 'Ambre Souverain Extrait de Parfum',
    category: 'Haute Fragrance',
    collection: 'Best Sellers',
    description:
      'A luminous oriental-amber extrait bottled at 32% concentration in a heavy faceted crystal flacon. Opens with Calabrian bergamot and crimson saffron before unfolding into aged Damask rose, warm royal oud, and velvety Madagascar vanilla bean.',
    originalPriceCents: 39500,
    priceCents: 34500,
    imageUrl: '/src/assets/images/product_oud_parfum_1797870283129.jpg',
    stock: 31,
    colors: ['Eau Extrait (Amber)'],
    sizes: ['50 ml', '100 ml'],
    material: 'Faceted Crystal Flacon & Brushed Brass Cap',
    specifications: [
      { label: 'Concentration', value: '32% Extrait de Parfum' },
      { label: 'Top Notes', value: 'Saffron, Bergamot, Pink Pepper' },
      { label: 'Heart Notes', value: 'Damask Rose, Smoked Iris' },
      { label: 'Base Notes', value: 'Royal Oud, Ambergris, Vanilla' },
      { label: 'Crafted In', value: 'Grasse, France' },
    ],
    ratingTenths: 49,
    reviewCount: 2,
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: true,
  },
  {
    sku: 'MA-1005',
    name: 'Solstice Baroque Pearl Pendant',
    category: 'Fine Jewelry',
    collection: 'New Arrivals',
    description:
      'Suspended from a fine 18k champagne-gold cable chain, each organic South Sea baroque pearl is individually selected for its warm ivory orient and paired with a bezel-set deep burgundy garnet—celebrating quiet natural asymmetry.',
    originalPriceCents: 165000,
    priceCents: 129000,
    imageUrl: '/src/assets/images/product_pearl_necklace_1797870281602.jpg',
    stock: 9,
    colors: ['Champagne Gold / Garnet'],
    sizes: ['16 in', '18 in', '20 in'],
    material: '18k Champagne Gold, South Sea Pearl & Garnet',
    specifications: [
      { label: 'Pearl Size', value: '12–14mm Natural Baroque' },
      { label: 'Accent Stone', value: '0.45ct Almandine Garnet' },
      { label: 'Chain', value: 'Adjustable 18k Recycled Gold' },
      { label: 'Clasp', value: 'Signature Lobster with Tag' },
      { label: 'Certification', value: 'Includes Atelier Authenticity Card' },
    ],
    ratingTenths: 50,
    reviewCount: 1,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
  },
  {
    sku: 'MA-1006',
    name: 'The Royal Atelier Gift Coffret',
    category: 'Bespoke Gifts',
    collection: 'Featured',
    description:
      'Our signature burgundy velvet presentation trunk curated for milestone gifting. Includes a miniature Ambre Souverain travel flacon, a monogrammed silk pocket square, and a wax-sealed parchment certificate redeemable for private fitting or custom engraving.',
    originalPriceCents: 64000,
    priceCents: 49500,
    imageUrl: '',
    stock: 18,
    colors: ['Royal Burgundy Velvet', 'Dark Espresso Velvet'],
    sizes: ['Signature Edition', 'Grand Trunk'],
    material: 'Cotton Velvet, Brass Hardware & Linen Paper',
    specifications: [
      { label: 'Contents', value: '15ml Extrait, Silk Square, Wax-Sealed Card' },
      { label: 'Box Material', value: 'Hand-Bound Burgundy Velvet' },
      { label: 'Personalization', value: 'Complimentary 3-Initial Gold Foil' },
      { label: 'Dispatch', value: 'White-Glove Wrapped Presentation' },
    ],
    ratingTenths: 49,
    reviewCount: 1,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
  },
];

const INITIAL_REVIEWS: Record<
  string,
  Array<{ authorName: string; rating: number; title: string; comment: string }>
> = {
  'MA-1001': [
    {
      authorName: 'Camille Laurent',
      rating: 5,
      title: 'Extraordinary structure and leather scent',
      comment:
        'The burgundy shade shifts subtly from plum to deep garnet in daylight. Every stitch around the brushed gold clasp is flawless, and it holds its crisp silhouette even when filled.',
    },
    {
      authorName: 'Eleanor Whitfield',
      rating: 5,
      title: 'Quiet elegance for travel and evenings',
      comment:
        'Arrived wrapped in thick ivory linen with a handwritten note. The lambskin lining feels remarkably supple and the petite size carries all my essentials effortlessly.',
    },
  ],
  'MA-1002': [
    {
      authorName: 'Henrik Lindqvist',
      rating: 5,
      title: 'Superb dial proportions',
      comment:
        'At 39mm the Chronographe Impérial slips cleanly under a shirt cuff. The fluted bezel catches evening light without ever feeling ostentatious.',
    },
    {
      authorName: 'Julian Mercer',
      rating: 5,
      title: 'Heirloom finishing',
      comment:
        'The warmth of the champagne gold against the burgundy alligator strap is unforgettable. Keeps impeccable time straight out of the box.',
    },
  ],
  'MA-1003': [
    {
      authorName: 'Priya Deshmukh',
      rating: 5,
      title: 'Rich silk weight and crisp roll hem',
      comment:
        'You can feel the 18-momme silk quality immediately. It drapes gracefully over tailored coats and the gold motif complements both ivory and black.',
    },
  ],
  'MA-1004': [
    {
      authorName: 'Amélie Moreau',
      rating: 5,
      title: 'Warm, velvety longevity',
      comment:
        'Two sprays last past midnight. The Damask rose softens the oud into something deeply comforting and poised rather than sharp.',
    },
    {
      authorName: 'David Chen',
      rating: 5,
      title: 'The crystal bottle alone is sculpture',
      comment:
        'Substantial glass weight and a satisfyingly crisp brass cap. Quickly became my signature evening fragrance.',
    },
  ],
  'MA-1005': [
    {
      authorName: 'Sophia Alvarez',
      rating: 5,
      title: 'Truly one-of-a-kind pearl orient',
      comment:
        'The tiny deep garnet above the baroque pearl echoes the burgundy palette beautifully. Looks delicate yet wonderfully luminous.',
    },
  ],
  'MA-1006': [
    {
      authorName: 'Nadia Kapoor',
      rating: 5,
      title: 'Unmatched unboxing presentation',
      comment:
        'Ordered the monogrammed coffret as an anniversary gift. The wax-sealed parchment and velvet trunk made a lasting impression.',
    },
  ],
};

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      console.error('Database seed warning:', err);
    });
  }
  await seedPromise;
}

async function runSeed() {
  const existingCountResult = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(products);

  if ((existingCountResult[0]?.count ?? 0) > 0) {
    return;
  }

  for (const item of INITIAL_PRODUCTS) {
    const [inserted] = await db
      .insert(products)
      .values(item)
      .onConflictDoNothing({ target: products.sku })
      .returning();

    const productRow =
      inserted ??
      (
        await db
          .select()
          .from(products)
          .where(eq(products.sku, item.sku))
          .limit(1)
      )[0];

    if (!productRow) continue;

    const itemReviews = INITIAL_REVIEWS[item.sku] ?? [];
    for (const review of itemReviews) {
      await db.insert(reviews).values({
        productId: productRow.id,
        authorName: review.authorName,
        rating: review.rating,
        title: review.title,
        comment: review.comment,
        verifiedPurchase: true,
      });
    }
  }

  // Seed 2 initial realistic orders so the Admin Dashboard looks rich on first visit
  const existingOrders = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(orders);

  if ((existingOrders[0]?.count ?? 0) === 0) {
    const tote = await db
      .select()
      .from(products)
      .where(eq(products.sku, 'MA-1001'))
      .limit(1);
    const parfum = await db
      .select()
      .from(products)
      .where(eq(products.sku, 'MA-1004'))
      .limit(1);

    if (tote[0]) {
      const [ord1] = await db
        .insert(orders)
        .values({
          orderNumber: 'MA-10482',
          userId: null,
          customerName: 'Victoria Sterling',
          customerEmail: 'victoria.sterling@example.com',
          customerPhone: '+44 20 7946 0921',
          shippingAddress: '18 Mount Street, Mayfair',
          city: 'London',
          postalCode: 'W1K 2RN',
          paymentMethod: 'Cash on Delivery',
          status: 'Shipped',
          subtotalCents: tote[0].priceCents,
          shippingCents: 0,
          totalCents: tote[0].priceCents,
        })
        .onConflictDoNothing({ target: orders.orderNumber })
        .returning();

      if (ord1) {
        await db.insert(orderItems).values({
          orderId: ord1.id,
          productId: tote[0].id,
          productName: tote[0].name,
          productSku: tote[0].sku,
          imageUrl: tote[0].imageUrl,
          selectedColor: 'Royal Burgundy',
          selectedSize: 'Medium',
          unitPriceCents: tote[0].priceCents,
          quantity: 1,
        });
      }
    }

    if (parfum[0]) {
      const [ord2] = await db
        .insert(orders)
        .values({
          orderNumber: 'MA-10495',
          userId: null,
          customerName: 'Arjun Mehta',
          customerEmail: 'arjun.mehta@example.com',
          customerPhone: '+65 6789 4321',
          shippingAddress: '24 Nassim Road',
          city: 'Singapore',
          postalCode: '258405',
          paymentMethod: 'Cash on Delivery',
          status: 'Confirmed',
          subtotalCents: parfum[0].priceCents * 2,
          shippingCents: 0,
          totalCents: parfum[0].priceCents * 2,
        })
        .onConflictDoNothing({ target: orders.orderNumber })
        .returning();

      if (ord2) {
        await db.insert(orderItems).values({
          orderId: ord2.id,
          productId: parfum[0].id,
          productName: parfum[0].name,
          productSku: parfum[0].sku,
          imageUrl: parfum[0].imageUrl,
          selectedColor: 'Eau Extrait (Amber)',
          selectedSize: '100 ml',
          unitPriceCents: parfum[0].priceCents,
          quantity: 2,
        });
      }
    }
  }
}
