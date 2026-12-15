import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  artworkFiles,
  banners,
  cartItems,
  clients,
  coupons,
  customDesigns,
  inquiries,
  orderItems,
  orders,
  products,
  siteSettings,
  users,
} from './schema.ts';
import {
  DEFAULT_SITE_SETTINGS,
  SEED_BANNERS,
  SEED_CLIENTS,
  SEED_COUPONS,
  SEED_PRODUCTS,
} from './seed-data.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const existingProducts = await db.select({ count: sql<number>`count(*)::int` }).from(products);
      if ((existingProducts[0]?.count ?? 0) === 0) {
        await db.insert(products).values(SEED_PRODUCTS).onConflictDoNothing();
      }

      const existingBanners = await db.select({ count: sql<number>`count(*)::int` }).from(banners);
      if ((existingBanners[0]?.count ?? 0) === 0) {
        await db.insert(banners).values(SEED_BANNERS);
      }

      const existingClients = await db.select({ count: sql<number>`count(*)::int` }).from(clients);
      if ((existingClients[0]?.count ?? 0) === 0) {
        await db.insert(clients).values(SEED_CLIENTS);
      }

      const existingCoupons = await db.select({ count: sql<number>`count(*)::int` }).from(coupons);
      if ((existingCoupons[0]?.count ?? 0) === 0) {
        await db.insert(coupons).values(SEED_COUPONS).onConflictDoNothing();
      }

      const existingSettings = await db.select({ count: sql<number>`count(*)::int` }).from(siteSettings);
      if ((existingSettings[0]?.count ?? 0) === 0) {
        const rows = Object.entries(DEFAULT_SITE_SETTINGS).map(([key, value]) => ({
          key,
          value,
        }));
        await db.insert(siteSettings).values(rows).onConflictDoNothing();
      }
    } catch (error) {
      seedPromise = null;
      console.error('Database seed failed:', error);
      throw new Error('Failed to initialize catalog data.', { cause: error });
    }
  })();
  return seedPromise;
}

export async function getOrCreateUser(uid: string, email: string, name = '', role = 'customer') {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email, name, role })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
          ...(role === 'admin' ? { role: 'admin' } : {}),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user profile.', { cause: error });
  }
}

export async function listProducts(filters: {
  category?: string;
  brand?: string;
  subcategory?: string;
  search?: string;
  includeInactive?: boolean;
}) {
  try {
    await ensureSeeded();
    const conditions = [];
    if (!filters.includeInactive) {
      conditions.push(eq(products.status, 'active'));
    }
    if (filters.category && filters.category !== 'All') {
      conditions.push(eq(products.category, filters.category));
    }
    if (filters.brand && filters.brand !== 'All') {
      if (filters.brand === 'Kompass Print' || filters.brand === 'Zodiac Forms') {
        conditions.push(or(eq(products.brand, filters.brand), eq(products.brand, 'Both')));
      } else if (filters.brand === 'Both') {
        conditions.push(eq(products.brand, 'Both'));
      }
    }
    if (filters.subcategory) {
      conditions.push(ilike(products.subcategory, `%${filters.subcategory}%`));
    }
    if (filters.search) {
      const q = `%${filters.search}%`;
      conditions.push(
        or(
          ilike(products.name, q),
          ilike(products.subtitle, q),
          ilike(products.subcategory, q),
          ilike(products.sku, q),
          ilike(products.description, q),
        ),
      );
    }

    return await db
      .select()
      .from(products)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(products.sortOrder), asc(products.id));
  } catch (error) {
    console.error('Product query failed:', error);
    throw new Error('Unable to load products right now.', { cause: error });
  }
}

export async function getProductBySlugOrId(identifier: string) {
  try {
    await ensureSeeded();
    const numId = Number(identifier);
    const rows =
      Number.isInteger(numId) && numId > 0
        ? await db.select().from(products).where(eq(products.id, numId)).limit(1)
        : await db.select().from(products).where(eq(products.slug, identifier)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Single product query failed:', error);
    throw new Error('Unable to load product details.', { cause: error });
  }
}

export async function getAllSettingsMap() {
  try {
    await ensureSeeded();
    const rows = await db.select().from(siteSettings);
    const map: Record<string, Record<string, unknown>> = { ...DEFAULT_SITE_SETTINGS };
    for (const row of rows) {
      map[row.key] = row.value;
    }
    return map;
  } catch (error) {
    console.error('Site settings query failed:', error);
    throw new Error('Unable to load website configuration.', { cause: error });
  }
}

export async function getPublicBanners() {
  try {
    await ensureSeeded();
    return await db
      .select()
      .from(banners)
      .where(eq(banners.enabled, true))
      .orderBy(asc(banners.sortOrder), asc(banners.id));
  } catch (error) {
    console.error('Banners query failed:', error);
    throw new Error('Unable to load banners.', { cause: error });
  }
}

export async function getPublicClients() {
  try {
    await ensureSeeded();
    return await db.select().from(clients).orderBy(desc(clients.featured), asc(clients.id));
  } catch (error) {
    console.error('Clients query failed:', error);
    throw new Error('Unable to load client testimonials.', { cause: error });
  }
}

export async function getUserCartWithDetails(userId: number) {
  try {
    const rows = await db
      .select({
        cartItem: cartItems,
        product: products,
        design: customDesigns,
      })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .leftJoin(customDesigns, eq(cartItems.designId, customDesigns.id))
      .where(eq(cartItems.userId, userId))
      .orderBy(desc(cartItems.createdAt));
    return rows;
  } catch (error) {
    console.error('Cart query failed:', error);
    throw new Error('Unable to load shopping cart.', { cause: error });
  }
}

export async function getOrdersWithItems(userId?: number) {
  try {
    const orderRows = userId
      ? await db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt))
      : await db.select().from(orders).orderBy(desc(orders.createdAt));

    if (orderRows.length === 0) return [];

    const allItems = await db.select().from(orderItems);
    const itemsByOrder = new Map<number, typeof allItems>();
    for (const item of allItems) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    return orderRows.map((o) => ({
      ...o,
      items: itemsByOrder.get(o.id) ?? [],
    }));
  } catch (error) {
    console.error('Orders query failed:', error);
    throw new Error('Unable to load orders.', { cause: error });
  }
}

export async function getOrderByNumberForTracking(orderNumber: string) {
  try {
    const normalized = orderNumber.trim().toUpperCase();
    const withHash = normalized.startsWith('#') ? normalized : `#${normalized}`;
    const rows = await db
      .select()
      .from(orders)
      .where(or(eq(orders.orderNumber, withHash), eq(orders.orderNumber, normalized)))
      .limit(1);
    const order = rows[0];
    if (!order) return null;
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    // Sanitize PII for unauthenticated tracking lookup
    return {
      orderNumber: order.orderNumber,
      brandDivision: order.brandDivision,
      orderType: order.orderType,
      status: order.status,
      paymentStatus: order.paymentStatus,
      trackingNumber: order.trackingNumber,
      city: order.city,
      state: order.state,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      statusHistory: order.statusHistory,
      itemCount: items.length,
      items: items.map((i) => ({
        productName: i.productName,
        quantity: i.quantity,
        brand: i.brand,
        printingMethod: i.printingMethod,
        mockupApproved: i.mockupApproved,
      })),
    };
  } catch (error) {
    console.error('Order tracking lookup failed:', error);
    throw new Error('Unable to look up order status.', { cause: error });
  }
}

export async function getAdminAnalytics() {
  try {
    const [orderStats] = await db
      .select({
        totalOrders: sql<number>`count(*)::int`,
        totalSales: sql<number>`coalesce(sum(${orders.totalPayable}), 0)::int`,
        pendingOrders: sql<number>`count(*) filter (where ${orders.status} in ('New Order', 'Artwork Pending', 'Mockup Generated', 'Awaiting Customer Approval', 'Payment Pending / Confirmed'))::int`,
        productionOrders: sql<number>`count(*) filter (where ${orders.status} in ('Approved', 'Production', 'Quality Check', 'Dispatched'))::int`,
        completedOrders: sql<number>`count(*) filter (where ${orders.status} = 'Delivered')::int`,
      })
      .from(orders);

    const [customerStats] = await db
      .select({
        totalCustomers: sql<number>`count(*)::int`,
      })
      .from(users);

    const [designStats] = await db
      .select({
        approvedMockups: sql<number>`count(*) filter (where ${customDesigns.approvalStatus} = 'approved')::int`,
        totalDesigns: sql<number>`count(*)::int`,
      })
      .from(customDesigns);

    const [productStats] = await db
      .select({
        totalProducts: sql<number>`count(*)::int`,
      })
      .from(products);

    const [artworkStats] = await db
      .select({
        totalArtwork: sql<number>`count(*)::int`,
      })
      .from(artworkFiles);

    const [inquiryStats] = await db
      .select({
        totalInquiries: sql<number>`count(*)::int`,
      })
      .from(inquiries);

    return {
      totalSales: orderStats?.totalSales ?? 0,
      totalOrders: orderStats?.totalOrders ?? 0,
      pendingOrders: orderStats?.pendingOrders ?? 0,
      productionOrders: orderStats?.productionOrders ?? 0,
      completedOrders: orderStats?.completedOrders ?? 0,
      totalCustomers: customerStats?.totalCustomers ?? 0,
      approvedMockups: designStats?.approvedMockups ?? 0,
      totalDesigns: designStats?.totalDesigns ?? 0,
      totalProducts: productStats?.totalProducts ?? 0,
      totalArtwork: artworkStats?.totalArtwork ?? 0,
      totalInquiries: inquiryStats?.totalInquiries ?? 0,
    };
  } catch (error) {
    console.error('Admin analytics query failed:', error);
    throw new Error('Unable to load operations metrics.', { cause: error });
  }
}
