import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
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
  type OrderStatusEvent,
  type PricingTier,
} from './src/db/schema.ts';
import {
  ensureSeeded,
  getAdminAnalytics,
  getAllSettingsMap,
  getOrderByNumberForTracking,
  getOrdersWithItems,
  getProductBySlugOrId,
  getPublicBanners,
  getPublicClients,
  getUserCartWithDetails,
  listProducts,
} from './src/db/queries.ts';
import { BRAND_ASSETS } from './src/db/seed-data.ts';
import { requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const PORT = Number(process.env['PORT'] ?? 3000);
const UPLOAD_DIR = path.resolve(process.cwd(), 'private_uploads');
const PUBLIC_MEDIA_DIR = path.resolve(process.cwd(), 'public_media');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_MEDIA_DIR, { recursive: true });

export const ORDER_WORKFLOW_STAGES = [
  'New Order',
  'Artwork Pending',
  'Mockup Generated',
  'Awaiting Customer Approval',
  'Approved',
  'Payment Pending / Confirmed',
  'Production',
  'Quality Check',
  'Dispatched',
  'Delivered',
] as const;

const CUSTOMER_ALLOWED_EXT = new Set(['.png', '.jpg', '.jpeg', '.svg', '.pdf']);
const CUSTOMER_ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/svg+xml',
  'application/pdf',
]);

const ADMIN_PROD_ALLOWED_EXT = new Set(['.png', '.jpg', '.jpeg', '.svg', '.pdf', '.cdr', '.eps', '.ai']);
const ADMIN_MEDIA_ALLOWED_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const ADMIN_MEDIA_ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

function createDiskStorage(prefix: string, targetDir = UPLOAD_DIR) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, targetDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const rand = crypto.randomBytes(10).toString('hex');
      cb(null, `${prefix}_${Date.now()}_${rand}${ext}`);
    },
  });
}

const customerArtworkUpload = multer({
  storage: createDiskStorage('art', UPLOAD_DIR),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!CUSTOMER_ALLOWED_EXT.has(ext) || !CUSTOMER_ALLOWED_MIME.has(file.mimetype)) {
      cb(new Error('Invalid file type. Allowed formats: PNG, JPG, JPEG, SVG, PDF (max 10 MB).'));
      return;
    }
    cb(null, true);
  },
});

const adminProductionUpload = multer({
  storage: createDiskStorage('prod', UPLOAD_DIR),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ADMIN_PROD_ALLOWED_EXT.has(ext)) {
      cb(new Error('Unsupported production file format. Allowed: PDF, SVG, CDR, EPS, AI, PNG, JPG.'));
      return;
    }
    cb(null, true);
  },
});

const adminMediaUpload = multer({
  storage: createDiskStorage('media', PUBLIC_MEDIA_DIR),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ADMIN_MEDIA_ALLOWED_EXT.has(ext) || !ADMIN_MEDIA_ALLOWED_MIME.has(file.mimetype)) {
      cb(new Error('Invalid image file. Allowed formats: PNG, JPG, JPEG, WEBP (max 8 MB).'));
      return;
    }
    cb(null, true);
  },
});

function computeTierUnitPrice(basePrice: number, tiers: PricingTier[], qty: number): number {
  if (!tiers || tiers.length === 0) return basePrice;
  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty);
  let matched = basePrice;
  for (const tier of sorted) {
    if (qty >= tier.minQty && (tier.maxQty === null || qty <= tier.maxQty)) {
      matched = tier.unitPrice;
    } else if (qty >= tier.minQty && tier.maxQty === null) {
      matched = tier.unitPrice;
    }
  }
  return matched;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 80);
}

// --- Zod Schemas ---
const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  companyName: z.string().trim().max(160).optional(),
  gstin: z.string().trim().max(20).optional(),
  address: z.string().trim().max(400).optional(),
});

const inquirySchema = z.object({
  type: z.enum(['contact', 'quotation', 'newsletter', 'sample']).default('contact'),
  name: z.string().trim().max(120).optional().default(''),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(30).optional().default(''),
  companyName: z.string().trim().max(160).optional().default(''),
  productInterest: z.string().trim().max(200).optional().default(''),
  quantity: z.string().trim().max(60).optional().default(''),
  message: z.string().trim().max(2000).optional().default(''),
});

const designSchema = z.object({
  productId: z.number().int().positive(),
  selectedColor: z.string().trim().min(1).max(80),
  selectedSize: z.string().trim().min(1).max(100),
  quantity: z.number().int().min(1).max(500000),
  printingMethod: z.string().trim().min(1).max(120),
  customText: z.string().max(240).default(''),
  textColor: z.string().max(30).default('#2E2B7A'),
  fontFamily: z.string().max(80).default('Raleway'),
  productView: z.enum(['front', 'back', 'angle']).default('front'),
  params: z.object({
    x: z.number().min(-400).max(400),
    y: z.number().min(-400).max(400),
    scale: z.number().min(20).max(300),
    rotation: z.number().min(-180).max(180),
    bleedMm: z.number().min(0).max(20).default(3),
    safeAreaMm: z.number().min(0).max(25).default(5),
    opacity: z.number().min(10).max(100).default(100),
  }),
  originalArtworkId: z.number().int().positive().nullable().optional(),
  mockupDataUrl: z.string().max(4_000_000).nullable().optional(),
  driveMockupFileId: z.string().max(200).nullable().optional(),
  approvalStatus: z.enum(['draft', 'changes_requested', 'approved']).default('draft'),
  customerNotes: z.string().max(1000).default(''),
});

const cartAddSchema = z.object({
  productId: z.number().int().positive(),
  designId: z.number().int().positive().nullable().optional(),
  quantity: z.number().int().min(1).max(500000),
  selectedColor: z.string().trim().min(1).max(80).default('Standard'),
  selectedSize: z.string().trim().min(1).max(100).default('Standard'),
  printingMethod: z.string().trim().min(1).max(120).default('Standard Print'),
});

const checkoutSchema = z.object({
  companyName: z.string().trim().min(1).max(160),
  contactName: z.string().trim().min(1).max(120),
  contactEmail: z.string().trim().email().max(180),
  contactPhone: z.string().trim().min(6).max(30),
  gstin: z.string().trim().max(20).optional().default(''),
  deliveryAddress: z.string().trim().min(5).max(400),
  city: z.string().trim().min(1).max(80).default('Mumbai'),
  state: z.string().trim().min(1).max(80).default('Maharashtra'),
  pincode: z.string().trim().min(4).max(12).default('400093'),
  orderType: z.enum(['standard', 'quotation']).default('standard'),
  paymentMethod: z.string().trim().min(1).max(80).default('UPI QR Payment'),
  upiBrandAccount: z.enum(['Kompass Print', 'Zodiac Forms']).optional(),
  utrReference: z
    .string()
    .trim()
    .max(35)
    .refine((v) => v === '' || /^[a-zA-Z0-9-]{6,35}$/.test(v), 'UTR must be 6–35 alphanumeric characters')
    .optional()
    .default(''),
  couponCode: z.string().trim().max(40).optional().default(''),
  directDesignId: z.number().int().positive().optional(),
  directProductId: z.number().int().positive().optional(),
  directQuantity: z.number().int().positive().optional(),
});

const safeImageUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => /^https?:\/\/.+/i.test(val) || /^\/media\/[a-zA-Z0-9._-]+$/.test(val),
    'Must be a valid image URL or uploaded photo path',
  );

const productUpsertSchema = z.object({
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().min(2).max(60),
  slug: z.string().trim().max(120).optional(),
  subtitle: z.string().trim().min(2).max(240),
  description: z.string().trim().min(5).max(3000),
  brand: z.enum(['Kompass Print', 'Zodiac Forms', 'Both']),
  category: z.enum(['Printing', 'Corporate Gifting', 'Branding']),
  subcategory: z.string().trim().min(2).max(100),
  images: z.array(safeImageUrlSchema).min(1).max(10),
  colors: z
    .array(z.object({ name: z.string().trim().min(1), hex: z.string().trim().min(4).max(20) }))
    .default([{ name: 'Deep Navy', hex: '#2E2B7A' }]),
  sizes: z.array(z.string().trim().min(1)).default(['Standard']),
  material: z.string().trim().min(2).max(200),
  moq: z.number().int().min(1).max(100000),
  quantityOptions: z.array(z.number().int().positive()).default([25, 50, 100, 250]),
  pricingModel: z.enum(['fixed', 'tiered', 'quotation']).default('tiered'),
  basePrice: z.number().int().min(1).max(10_000_000),
  pricingTiers: z
    .array(
      z.object({
        minQty: z.number().int().positive(),
        maxQty: z.number().int().positive().nullable(),
        unitPrice: z.number().int().positive(),
        savingsLabel: z.string().trim().max(60),
      }),
    )
    .default([]),
  customizable: z.boolean().default(true),
  printingMethods: z.array(z.string().trim().min(1)).default(['4-Color Offset']),
  productionTime: z.string().trim().min(2).max(120),
  shippingInfo: z.string().trim().min(2).max(240),
  printAreaMm: z.string().trim().max(120).default('85mm × 60mm'),
  status: z.enum(['active', 'draft', 'out_of_stock']).default('active'),
  isFeatured: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  isBestseller: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(100000).optional(),
});

const bannerUpsertSchema = z.object({
  title: z.string().trim().min(2).max(240),
  subtitle: z.string().trim().max(300).default(''),
  badgeText: z.string().trim().max(60).default('Featured'),
  badgeTone: z.enum(['primary', 'secondary', 'tertiary', 'zodiac']).default('primary'),
  imageUrl: safeImageUrlSchema,
  linkUrl: z.string().trim().min(1).max(200).default('/products'),
  sortOrder: z.number().int().min(0).max(999).default(1),
  enabled: z.boolean().default(true),
});

const clientUpsertSchema = z.object({
  name: z.string().trim().min(2).max(160),
  industry: z.string().trim().min(2).max(120),
  logoUrl: z.union([z.literal(''), safeImageUrlSchema]).optional().default(''),
  testimonial: z.string().trim().max(1000).optional().default(''),
  contactPerson: z.string().trim().max(120).optional().default(''),
  contactRole: z.string().trim().max(120).optional().default(''),
  featured: z.boolean().default(true),
});

const paymentsSettingsSchema = z.object({
  upiOnly: z.boolean().default(true),
  kompassUpiId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{2,80}@[a-zA-Z0-9.-]{2,40}$/, 'Invalid Kompass Print UPI ID'),
  kompassPayeeName: z.string().trim().min(2).max(120).default('Kompass Print'),
  zodiacUpiId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{2,80}@[a-zA-Z0-9.-]{2,40}$/, 'Invalid Zodiac Forms UPI ID'),
  zodiacPayeeName: z.string().trim().min(2).max(120).default('Zodiac Forms'),
  upiNote: z.string().trim().max(300).optional().default(''),
});

const couponUpsertSchema = z.object({
  code: z.string().trim().min(2).max(32),
  description: z.string().trim().min(2).max(200),
  discountType: z.enum(['percent', 'flat']),
  discountValue: z.number().int().positive().max(100000),
  minOrderAmount: z.number().int().min(0).default(0),
  active: z.boolean().default(true),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  const generalApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 400,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const sensitiveLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 35,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a few minutes before retrying.' },
  });

  app.use('/api', generalApiLimiter);
  app.use(
    '/media',
    express.static(PUBLIC_MEDIA_DIR, {
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  // ==================== SEO: SITEMAP & ROBOTS ====================
  app.get('/robots.txt', (_req, res) => {
    const base = (process.env['APP_URL'] || 'https://www.kompassprint.com').replace(/\/$/, '');
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${base}/sitemap.xml`,
      ].join('\n'),
    );
  });

  app.get('/sitemap.xml', async (_req, res) => {
    try {
      const base = (process.env['APP_URL'] || 'https://www.kompassprint.com').replace(/\/$/, '');
      const allProducts = await listProducts({});
      const staticPaths = [
        '/',
        '/about',
        '/home',
        '/printing',
        '/corporate-gifting',
        '/branding',
        '/zodiac-forms',
        '/products',
        '/categories',
        '/studio',
        '/mockup-preview',
        '/clients',
        '/gallery',
        '/contact',
        '/track-order',
      ];
      const urls = [
        ...staticPaths.map((p) => `<url><loc>${base}${p}</loc><changefreq>weekly</changefreq></url>`),
        ...allProducts.map(
          (prod) =>
            `<url><loc>${base}/products/${encodeURIComponent(prod.slug)}</loc><changefreq>weekly</changefreq></url>`,
        ),
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
      res.type('application/xml').send(xml);
    } catch {
      res.status(500).type('text/plain').send('Unable to generate sitemap');
    }
  });

  // ==================== PUBLIC STOREFRONT ROUTES ====================
  app.get('/api/bootstrap', async (_req, res) => {
    try {
      await ensureSeeded();
      const [allProducts, publicBanners, publicClients, settings, activeCoupons] = await Promise.all([
        listProducts({}),
        getPublicBanners(),
        getPublicClients(),
        getAllSettingsMap(),
        db.select().from(coupons).where(eq(coupons.active, true)),
      ]);

      const categoryCounts = {
        All: allProducts.length,
        Printing: allProducts.filter((p) => p.category === 'Printing').length,
        'Corporate Gifting': allProducts.filter((p) => p.category === 'Corporate Gifting').length,
        Branding: allProducts.filter((p) => p.category === 'Branding').length,
        'Zodiac Forms': allProducts.filter((p) => p.brand === 'Zodiac Forms' || p.brand === 'Both').length,
      };

      res.json({
        brandAssets: BRAND_ASSETS,
        banners: publicBanners,
        clients: publicClients,
        settings,
        coupons: activeCoupons,
        categoryCounts,
        featuredProducts: allProducts.filter((p) => p.isFeatured).slice(0, 8),
        bestsellerProducts: allProducts.filter((p) => p.isBestseller).slice(0, 8),
        trendingProducts: allProducts.filter((p) => p.isTrending).slice(0, 8),
        products: allProducts,
      });
    } catch (error) {
      console.error('Bootstrap error:', error);
      res.status(500).json({ error: 'Unable to load storefront catalog.' });
    }
  });

  app.get('/api/products', async (req, res) => {
    try {
      const category = typeof req.query['category'] === 'string' ? req.query['category'] : undefined;
      const brand = typeof req.query['brand'] === 'string' ? req.query['brand'] : undefined;
      const subcategory = typeof req.query['subcategory'] === 'string' ? req.query['subcategory'] : undefined;
      const search = typeof req.query['search'] === 'string' ? req.query['search'] : undefined;
      const customizable = typeof req.query['customizable'] === 'string' ? req.query['customizable'] : undefined;
      const pricingModel = typeof req.query['pricingModel'] === 'string' ? req.query['pricingModel'] : undefined;

      let rows = await listProducts({ category, brand, subcategory, search });
      if (customizable === 'true') {
        rows = rows.filter((p) => p.customizable);
      }
      if (pricingModel && pricingModel !== 'All') {
        rows = rows.filter((p) => p.pricingModel === pricingModel);
      }
      res.json({ products: rows });
    } catch (error) {
      console.error('List products error:', error);
      res.status(500).json({ error: 'Unable to load products.' });
    }
  });

  app.get('/api/products/:slugOrId', async (req, res) => {
    try {
      const product = await getProductBySlugOrId(req.params.slugOrId);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      const related = (await listProducts({ category: product.category }))
        .filter((p) => p.id !== product.id)
        .slice(0, 4);
      res.json({ product, related });
    } catch (error) {
      console.error('Product detail error:', error);
      res.status(500).json({ error: 'Unable to load product details.' });
    }
  });

  app.get('/api/orders/track/:orderNumber', async (req, res) => {
    try {
      const result = await getOrderByNumberForTracking(req.params.orderNumber);
      if (!result) {
        res.status(404).json({ error: 'Order number not found. Check your order ID (e.g. KP-1001).' });
        return;
      }
      res.json({ order: result, stages: ORDER_WORKFLOW_STAGES });
    } catch (error) {
      console.error('Track order error:', error);
      res.status(500).json({ error: 'Unable to look up order.' });
    }
  });

  app.post('/api/inquiries', sensitiveLimiter, async (req, res) => {
    try {
      const parsed = inquirySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please complete all required inquiry fields with a valid email.' });
        return;
      }
      await ensureSeeded();
      const [inserted] = await db.insert(inquiries).values(parsed.data).returning();
      res.status(201).json({
        inquiry: inserted,
        message:
          parsed.data.type === 'newsletter'
            ? 'Subscribed to Kompass Print & Zodiac Forms procurement updates.'
            : 'Your inquiry has been logged. Our B2B print desk will respond shortly.',
      });
    } catch (error) {
      console.error('Inquiry submit error:', error);
      res.status(500).json({ error: 'Unable to submit inquiry right now.' });
    }
  });

  app.post('/api/coupons/validate', async (req, res) => {
    try {
      await ensureSeeded();
      const code = String(req.body?.code ?? '').trim().toUpperCase();
      const subtotal = Number(req.body?.subtotal ?? 0);
      if (!code) {
        res.status(400).json({ error: 'Please enter a coupon code.' });
        return;
      }
      const [coupon] = await db
        .select()
        .from(coupons)
        .where(and(eq(coupons.code, code), eq(coupons.active, true)))
        .limit(1);

      if (!coupon) {
        res.status(404).json({ error: 'Invalid or expired coupon code.' });
        return;
      }
      if (subtotal < coupon.minOrderAmount) {
        res.status(400).json({
          error: `Minimum order value of ₹${coupon.minOrderAmount.toLocaleString('en-IN')} required for ${coupon.code}.`,
        });
        return;
      }
      const discount =
        coupon.discountType === 'percent'
          ? Math.round((subtotal * coupon.discountValue) / 100)
          : Math.min(subtotal, coupon.discountValue);

      res.json({ coupon, discount });
    } catch (error) {
      console.error('Coupon validation error:', error);
      res.status(500).json({ error: 'Unable to validate coupon.' });
    }
  });

  // ==================== AUTHENTICATED CUSTOMER ROUTES ====================
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const [user] = await db.select().from(users).where(eq(users.id, req.dbUser!.id)).limit(1);
      res.json({ user });
    } catch (error) {
      console.error('Profile fetch error:', error);
      res.status(500).json({ error: 'Unable to fetch profile.' });
    }
  });

  app.put('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = profileUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid profile details provided.' });
        return;
      }
      const [updated] = await db
        .update(users)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(users.id, req.dbUser!.id))
        .returning();
      res.json({ user: updated });
    } catch (error) {
      console.error('Profile update error:', error);
      res.status(500).json({ error: 'Unable to update profile.' });
    }
  });

  // --- Cart ---
  app.get('/api/cart', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await getUserCartWithDetails(req.dbUser!.id);
      res.json({ items: rows });
    } catch (error) {
      console.error('Get cart error:', error);
      res.status(500).json({ error: 'Unable to load cart.' });
    }
  });

  app.post('/api/cart', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = cartAddSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid cart item payload.' });
        return;
      }
      const [product] = await db
        .select()
        .from(products)
        .where(eq(products.id, parsed.data.productId))
        .limit(1);
      if (!product) {
        res.status(404).json({ error: 'Selected product does not exist.' });
        return;
      }
      const qty = Math.max(product.moq, parsed.data.quantity);
      const unitPrice = computeTierUnitPrice(product.basePrice, product.pricingTiers ?? [], qty);

      // Verify design ownership if attached
      let validDesignId: number | null = null;
      if (parsed.data.designId) {
        const [design] = await db
          .select()
          .from(customDesigns)
          .where(and(eq(customDesigns.id, parsed.data.designId), eq(customDesigns.userId, req.dbUser!.id)))
          .limit(1);
        if (design) validDesignId = design.id;
      }

      const [inserted] = await db
        .insert(cartItems)
        .values({
          userId: req.dbUser!.id,
          productId: product.id,
          designId: validDesignId,
          quantity: qty,
          selectedColor: parsed.data.selectedColor,
          selectedSize: parsed.data.selectedSize,
          printingMethod: parsed.data.printingMethod,
          unitPrice,
        })
        .returning();

      const items = await getUserCartWithDetails(req.dbUser!.id);
      res.status(201).json({ item: inserted, items });
    } catch (error) {
      console.error('Add cart error:', error);
      res.status(500).json({ error: 'Unable to add item to cart.' });
    }
  });

  app.put('/api/cart/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const quantity = Number(req.body?.quantity);
      if (!Number.isInteger(id) || !Number.isInteger(quantity) || quantity < 1) {
        res.status(400).json({ error: 'Invalid quantity.' });
        return;
      }
      const [existing] = await db
        .select()
        .from(cartItems)
        .where(and(eq(cartItems.id, id), eq(cartItems.userId, req.dbUser!.id)))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Cart item not found.' });
        return;
      }
      const [product] = await db.select().from(products).where(eq(products.id, existing.productId)).limit(1);
      const safeQty = Math.max(product?.moq ?? 1, quantity);
      const unitPrice = product
        ? computeTierUnitPrice(product.basePrice, product.pricingTiers ?? [], safeQty)
        : existing.unitPrice;

      await db
        .update(cartItems)
        .set({ quantity: safeQty, unitPrice, updatedAt: new Date() })
        .where(eq(cartItems.id, id));

      const items = await getUserCartWithDetails(req.dbUser!.id);
      res.json({ items });
    } catch (error) {
      console.error('Update cart error:', error);
      res.status(500).json({ error: 'Unable to update cart item.' });
    }
  });

  app.delete('/api/cart/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid cart item id.' });
        return;
      }
      await db
        .delete(cartItems)
        .where(and(eq(cartItems.id, id), eq(cartItems.userId, req.dbUser!.id)));
      const items = await getUserCartWithDetails(req.dbUser!.id);
      res.json({ items });
    } catch (error) {
      console.error('Delete cart error:', error);
      res.status(500).json({ error: 'Unable to remove item from cart.' });
    }
  });

  // --- Private Artwork Uploads & Downloads ---
  app.post('/api/artwork/upload', requireAuth, (req: AuthRequest, res) => {
    customerArtworkUpload.single('file')(req, res, async (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'File upload rejected.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No artwork file uploaded.' });
        return;
      }
      try {
        const category =
          req.body?.fileCategory === 'original_logo' ? 'original_logo' : 'original_artwork';
        const dpiWidth = Number(req.body?.dpiWidth) || null;
        const dpiHeight = Number(req.body?.dpiHeight) || null;
        const isVector =
          req.file.mimetype === 'image/svg+xml' || req.file.mimetype === 'application/pdf';
        const resolutionStatus = isVector
          ? 'vector_print_ready'
          : dpiWidth && dpiWidth < 600
            ? 'low_res_warning'
            : 'print_ready';

        const [record] = await db
          .insert(artworkFiles)
          .values({
            userId: req.dbUser!.id,
            originalFileName: sanitizeFilename(req.file.originalname),
            mimeType: req.file.mimetype,
            fileSizeBytes: req.file.size,
            fileCategory: category,
            storageLocation: 'local_secure',
            storagePath: path.basename(req.file.filename),
            dpiWidth,
            dpiHeight,
            resolutionStatus,
            colorProfile: isVector ? 'Vector / Scalable CMYK Ready' : '300 DPI Pre-Press Check',
          })
          .returning();

        res.status(201).json({ artwork: record });
      } catch (dbErr) {
        console.error('Artwork DB save error:', dbErr);
        res.status(500).json({ error: 'Failed to register uploaded artwork.' });
      }
    });
  });

  app.post('/api/artwork/register-drive', requireAuth, async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        originalFileName: z.string().trim().min(1).max(160),
        mimeType: z.string().trim().min(3).max(100),
        fileSizeBytes: z.number().int().min(0).max(50_000_000).default(0),
        fileCategory: z
          .enum(['original_logo', 'original_artwork', 'generated_mockup', 'approved_proof'])
          .default('original_artwork'),
        driveFileId: z.string().trim().min(3).max(200),
        driveWebViewLink: z.string().trim().max(500).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid Google Drive file metadata.' });
        return;
      }
      const [record] = await db
        .insert(artworkFiles)
        .values({
          userId: req.dbUser!.id,
          originalFileName: sanitizeFilename(parsed.data.originalFileName),
          mimeType: parsed.data.mimeType,
          fileSizeBytes: parsed.data.fileSizeBytes,
          fileCategory: parsed.data.fileCategory,
          storageLocation: 'google_drive',
          storagePath: `gdrive:${parsed.data.driveFileId}`,
          driveFileId: parsed.data.driveFileId,
          driveWebViewLink: parsed.data.driveWebViewLink ?? null,
          resolutionStatus: 'print_ready',
          colorProfile: 'Google Drive Linked Artwork',
        })
        .returning();
      res.status(201).json({ artwork: record });
    } catch (error) {
      console.error('Register Drive artwork error:', error);
      res.status(500).json({ error: 'Unable to link Google Drive file.' });
    }
  });

  app.get('/api/artwork', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(artworkFiles)
        .where(eq(artworkFiles.userId, req.dbUser!.id))
        .orderBy(desc(artworkFiles.createdAt));
      res.json({ files: rows });
    } catch (error) {
      console.error('List artwork error:', error);
      res.status(500).json({ error: 'Unable to load artwork files.' });
    }
  });

  app.get('/api/artwork/:id/download', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid file ID.' });
        return;
      }
      const [file] = await db.select().from(artworkFiles).where(eq(artworkFiles.id, id)).limit(1);
      if (!file) {
        res.status(404).json({ error: 'Artwork file not found.' });
        return;
      }
      if (file.userId !== req.dbUser!.id && req.dbUser!.role !== 'admin') {
        res.status(403).json({ error: 'Forbidden: You do not have access to this artwork file.' });
        return;
      }
      if (file.storageLocation === 'google_drive') {
        res.json({ driveFileId: file.driveFileId, driveWebViewLink: file.driveWebViewLink });
        return;
      }

      const safeBase = path.basename(file.storagePath);
      const resolvedPath = path.resolve(UPLOAD_DIR, safeBase);
      if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
        res.status(404).json({ error: 'Stored file not found on server.' });
        return;
      }

      const isSafeInlineRaster =
        req.query['inline'] === '1' &&
        (file.mimeType === 'image/png' || file.mimeType === 'image/jpeg');

      res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `${isSafeInlineRaster ? 'inline' : 'attachment'}; filename="${sanitizeFilename(file.originalFileName)}"`,
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(resolvedPath);
    } catch (error) {
      console.error('Download artwork error:', error);
      res.status(500).json({ error: 'Unable to download artwork file.' });
    }
  });

  // --- Custom Designs & Mockups ---
  app.get('/api/designs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(customDesigns)
        .where(eq(customDesigns.userId, req.dbUser!.id))
        .orderBy(desc(customDesigns.updatedAt));
      res.json({ designs: rows });
    } catch (error) {
      console.error('List designs error:', error);
      res.status(500).json({ error: 'Unable to load saved designs.' });
    }
  });

  app.post('/api/designs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = designSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid customization payload.' });
        return;
      }
      const [product] = await db
        .select()
        .from(products)
        .where(eq(products.id, parsed.data.productId))
        .limit(1);
      if (!product) {
        res.status(404).json({ error: 'Selected product not found.' });
        return;
      }

      const unitPrice = computeTierUnitPrice(
        product.basePrice,
        product.pricingTiers ?? [],
        Math.max(product.moq, parsed.data.quantity),
      );

      const [created] = await db
        .insert(customDesigns)
        .values({
          userId: req.dbUser!.id,
          productId: product.id,
          productName: product.name,
          selectedColor: parsed.data.selectedColor,
          selectedSize: parsed.data.selectedSize,
          quantity: Math.max(product.moq, parsed.data.quantity),
          printingMethod: parsed.data.printingMethod,
          customText: parsed.data.customText,
          textColor: parsed.data.textColor,
          fontFamily: parsed.data.fontFamily,
          productView: parsed.data.productView,
          params: parsed.data.params,
          originalArtworkId: parsed.data.originalArtworkId ?? null,
          mockupDataUrl: parsed.data.mockupDataUrl ?? null,
          driveMockupFileId: parsed.data.driveMockupFileId ?? null,
          approvalStatus: parsed.data.approvalStatus,
          customerNotes: parsed.data.customerNotes,
          unitPrice,
        })
        .returning();

      res.status(201).json({ design: created });
    } catch (error) {
      console.error('Save design error:', error);
      res.status(500).json({ error: 'Unable to save custom design.' });
    }
  });

  app.put('/api/designs/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid design ID.' });
        return;
      }
      const [existing] = await db
        .select()
        .from(customDesigns)
        .where(and(eq(customDesigns.id, id), eq(customDesigns.userId, req.dbUser!.id)))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Saved design not found.' });
        return;
      }
      const parsed = designSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid design update payload.' });
        return;
      }

      const [updated] = await db
        .update(customDesigns)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(customDesigns.id, id))
        .returning();

      res.json({ design: updated });
    } catch (error) {
      console.error('Update design error:', error);
      res.status(500).json({ error: 'Unable to update design.' });
    }
  });

  // --- Orders & Checkout ---
  app.get('/api/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userOrders = await getOrdersWithItems(req.dbUser!.id);
      res.json({ orders: userOrders, stages: ORDER_WORKFLOW_STAGES });
    } catch (error) {
      console.error('List customer orders error:', error);
      res.status(500).json({ error: 'Unable to load your orders.' });
    }
  });

  app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = checkoutSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please complete all required company and delivery fields.' });
        return;
      }

      const cartRows = await getUserCartWithDetails(req.dbUser!.id);

      interface LineCandidate {
        productId: number;
        designId: number | null;
        productName: string;
        sku: string;
        brand: string;
        quantity: number;
        unitPrice: number;
        selectedColor: string;
        selectedSize: string;
        printingMethod: string;
        artworkFileName: string;
        mockupApproved: boolean;
      }

      const lines: LineCandidate[] = [];

      if (parsed.data.directProductId) {
        const [prod] = await db
          .select()
          .from(products)
          .where(eq(products.id, parsed.data.directProductId))
          .limit(1);
        if (!prod) {
          res.status(404).json({ error: 'Product not found for quotation.' });
          return;
        }
        let designRow = null;
        if (parsed.data.directDesignId) {
          const [d] = await db
            .select()
            .from(customDesigns)
            .where(
              and(eq(customDesigns.id, parsed.data.directDesignId), eq(customDesigns.userId, req.dbUser!.id)),
            )
            .limit(1);
          designRow = d ?? null;
        }
        const qty = Math.max(prod.moq, parsed.data.directQuantity ?? designRow?.quantity ?? prod.moq);
        const unitPrice = computeTierUnitPrice(prod.basePrice, prod.pricingTiers ?? [], qty);
        lines.push({
          productId: prod.id,
          designId: designRow?.id ?? null,
          productName: prod.name,
          sku: prod.sku,
          brand: prod.brand,
          quantity: qty,
          unitPrice,
          selectedColor: designRow?.selectedColor ?? prod.colors?.[0]?.name ?? 'Standard',
          selectedSize: designRow?.selectedSize ?? prod.sizes?.[0] ?? 'Standard',
          printingMethod: designRow?.printingMethod ?? prod.printingMethods?.[0] ?? 'Standard',
          artworkFileName: designRow?.originalArtworkId ? `Artwork #${designRow.originalArtworkId}` : '',
          mockupApproved: designRow?.approvalStatus === 'approved',
        });
      } else {
        if (cartRows.length === 0) {
          res.status(400).json({ error: 'Your cart is empty. Add products before placing an order.' });
          return;
        }
        for (const row of cartRows) {
          const unitPrice = computeTierUnitPrice(
            row.product.basePrice,
            row.product.pricingTiers ?? [],
            row.cartItem.quantity,
          );
          lines.push({
            productId: row.product.id,
            designId: row.design?.id ?? null,
            productName: row.product.name,
            sku: row.product.sku,
            brand: row.product.brand,
            quantity: row.cartItem.quantity,
            unitPrice,
            selectedColor: row.cartItem.selectedColor,
            selectedSize: row.cartItem.selectedSize,
            printingMethod: row.cartItem.printingMethod,
            artworkFileName: row.design?.originalArtworkId ? `Artwork #${row.design.originalArtworkId}` : '',
            mockupApproved: row.design?.approvalStatus === 'approved',
          });
        }
      }

      const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);

      // Validate coupon server-side
      let discountAmount = 0;
      let appliedCoupon: string | null = null;
      if (parsed.data.couponCode) {
        const code = parsed.data.couponCode.toUpperCase();
        const [coupon] = await db
          .select()
          .from(coupons)
          .where(and(eq(coupons.code, code), eq(coupons.active, true)))
          .limit(1);
        if (coupon && subtotal >= coupon.minOrderAmount) {
          appliedCoupon = coupon.code;
          discountAmount =
            coupon.discountType === 'percent'
              ? Math.round((subtotal * coupon.discountValue) / 100)
              : Math.min(subtotal, coupon.discountValue);
        }
      }

      const taxable = Math.max(0, subtotal - discountAmount);
      const gstAmount = Math.round(taxable * 0.18);
      const shippingAmount = taxable >= 15000 ? 0 : 450;
      const totalPayable = taxable + gstAmount + shippingAmount;

      const hasZodiac = lines.some((l) => l.brand === 'Zodiac Forms');
      const hasKompass = lines.some((l) => l.brand === 'Kompass Print');
      const brandDivision =
        hasZodiac && hasKompass ? 'Both' : hasZodiac ? 'Zodiac Forms' : 'Kompass Print';

      const prefix = brandDivision === 'Zodiac Forms' ? 'ZF' : 'KP';
      const randDigits = Math.floor(1000 + Math.random() * 9000);
      const orderNumber = `#${prefix}-${randDigits}`;

      const hasApprovedMockup = lines.some((l) => l.mockupApproved);
      const initialStatus =
        parsed.data.orderType === 'quotation'
          ? 'New Order'
          : hasApprovedMockup
            ? 'Approved'
            : 'Artwork Pending';

      const allSettings = await getAllSettingsMap();
      const paymentCfg = (allSettings.payments || {}) as Record<string, unknown>;
      const kompassUpiId =
        typeof paymentCfg.kompassUpiId === 'string' && paymentCfg.kompassUpiId.includes('@')
          ? paymentCfg.kompassUpiId.trim()
          : '8560001177@ptaxis';
      const zodiacUpiId =
        typeof paymentCfg.zodiacUpiId === 'string' && paymentCfg.zodiacUpiId.includes('@')
          ? paymentCfg.zodiacUpiId.trim()
          : '7597333555@axl';
      const kompassPayeeName =
        typeof paymentCfg.kompassPayeeName === 'string' && paymentCfg.kompassPayeeName.trim()
          ? paymentCfg.kompassPayeeName.trim()
          : 'Kompass Print';
      const zodiacPayeeName =
        typeof paymentCfg.zodiacPayeeName === 'string' && paymentCfg.zodiacPayeeName.trim()
          ? paymentCfg.zodiacPayeeName.trim()
          : 'Zodiac Forms';

      const targetUpiBrand: 'Kompass Print' | 'Zodiac Forms' =
        brandDivision === 'Zodiac Forms'
          ? 'Zodiac Forms'
          : brandDivision === 'Both' && parsed.data.upiBrandAccount === 'Zodiac Forms'
            ? 'Zodiac Forms'
            : 'Kompass Print';

      const resolvedUpiId = targetUpiBrand === 'Zodiac Forms' ? zodiacUpiId : kompassUpiId;
      const resolvedPayeeName = targetUpiBrand === 'Zodiac Forms' ? zodiacPayeeName : kompassPayeeName;
      const resolvedPaymentMethod = `UPI QR (${resolvedUpiId})`;
      const submittedUtr = parsed.data.utrReference?.trim() || '';

      const upiParams = new URLSearchParams({
        pa: resolvedUpiId,
        pn: resolvedPayeeName,
        am: totalPayable.toFixed(2),
        cu: 'INR',
        tn: `Order ${orderNumber} - ${resolvedPayeeName}`,
      });
      const upiUri = `upi://pay?${upiParams.toString()}`;

      const initialHistory: OrderStatusEvent[] = [
        {
          status: 'New Order',
          note:
            parsed.data.orderType === 'quotation'
              ? 'Custom B2B quotation request submitted.'
              : submittedUtr
                ? `Order received via UPI (${resolvedUpiId}). Customer submitted UTR: ${submittedUtr}.`
                : `Order received. Awaiting UPI QR payment to ${resolvedUpiId}.`,
          at: new Date().toISOString(),
          by: parsed.data.contactName,
        },
      ];
      if (initialStatus !== 'New Order') {
        initialHistory.push({
          status: initialStatus,
          note: hasApprovedMockup
            ? 'Customer-approved studio mockup attached.'
            : 'Awaiting print-ready logo or proof approval.',
          at: new Date().toISOString(),
          by: 'Pre-Press Desk',
        });
      }

      const [createdOrder] = await db
        .insert(orders)
        .values({
          orderNumber,
          userId: req.dbUser!.id,
          companyName: parsed.data.companyName,
          contactName: parsed.data.contactName,
          contactEmail: parsed.data.contactEmail,
          contactPhone: parsed.data.contactPhone,
          gstin: parsed.data.gstin,
          deliveryAddress: parsed.data.deliveryAddress,
          city: parsed.data.city,
          state: parsed.data.state,
          pincode: parsed.data.pincode,
          brandDivision,
          orderType: parsed.data.orderType,
          status: initialStatus,
          paymentMethod: resolvedPaymentMethod,
          paymentStatus:
            parsed.data.orderType === 'quotation'
              ? 'Quotation Pending'
              : submittedUtr
                ? 'UPI Verification Pending'
                : 'Payment Pending',
          razorpayOrderId: submittedUtr || null,
          couponCode: appliedCoupon,
          discountAmount,
          subtotal,
          gstAmount,
          shippingAmount,
          totalPayable,
          statusHistory: initialHistory,
        })
        .returning();

      const insertedItems = await db
        .insert(orderItems)
        .values(
          lines.map((l) => ({
            orderId: createdOrder.id,
            productId: l.productId,
            designId: l.designId,
            productName: l.productName,
            sku: l.sku,
            brand: l.brand,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            lineTotal: l.unitPrice * l.quantity,
            selectedColor: l.selectedColor,
            selectedSize: l.selectedSize,
            printingMethod: l.printingMethod,
            artworkFileName: l.artworkFileName,
            mockupApproved: l.mockupApproved,
          })),
        )
        .returning();

      // Clear customer cart if checkout came from cart
      if (!parsed.data.directProductId) {
        await db.delete(cartItems).where(eq(cartItems.userId, req.dbUser!.id));
      }

      // Sync company details back to user profile
      await db
        .update(users)
        .set({
          companyName: parsed.data.companyName,
          phone: parsed.data.contactPhone,
          gstin: parsed.data.gstin,
          address: parsed.data.deliveryAddress,
          updatedAt: new Date(),
        })
        .where(eq(users.id, req.dbUser!.id));

      res.status(201).json({
        order: { ...createdOrder, items: insertedItems },
        upiPayment: {
          brand: targetUpiBrand,
          upiId: resolvedUpiId,
          payeeName: resolvedPayeeName,
          amount: totalPayable,
          upiUri,
          utrReference: submittedUtr || null,
          note:
            typeof paymentCfg.upiNote === 'string' && paymentCfg.upiNote.trim()
              ? paymentCfg.upiNote.trim()
              : 'Scan the UPI QR code with Google Pay, PhonePe, Paytm, or BHIM and submit your 12-digit UTR reference.',
        },
      });
    } catch (error) {
      console.error('Create order error:', error);
      res.status(500).json({ error: 'Unable to submit order. Please try again.' });
    }
  });

  app.post('/api/orders/:id/upi-reference', requireAuth, async (req: AuthRequest, res) => {
    try {
      const orderId = Number(req.params.id);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        res.status(400).json({ error: 'Invalid order ID.' });
        return;
      }
      const schema = z.object({
        utrReference: z
          .string()
          .trim()
          .regex(/^[a-zA-Z0-9-]{6,35}$/, 'Please enter a valid 6–35 character UPI UTR / Transaction ID.'),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid UPI UTR reference.' });
        return;
      }

      const [existing] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (!existing || (existing.userId !== req.dbUser!.id && req.dbUser!.role !== 'admin')) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const nextHistory: OrderStatusEvent[] = [
        ...(existing.statusHistory || []),
        {
          status: existing.status,
          note: `Customer submitted UPI UTR Reference: ${parsed.data.utrReference} (awaiting admin verification).`,
          at: new Date().toISOString(),
          by: req.dbUser!.name || req.dbUser!.email,
        },
      ];

      const nextPaymentStatus =
        existing.paymentStatus === 'Confirmed / Paid'
          ? 'Confirmed / Paid'
          : 'UPI Verification Pending';

      const [updated] = await db
        .update(orders)
        .set({
          razorpayOrderId: parsed.data.utrReference,
          paymentStatus: nextPaymentStatus,
          statusHistory: nextHistory,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId))
        .returning();

      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      res.json({ order: { ...updated, items } });
    } catch (error) {
      console.error('Submit UPI reference error:', error);
      res.status(500).json({ error: 'Unable to save UPI transaction reference.' });
    }
  });

  // --- Optional Gemini AI Print-Readiness & Branding Advisor (Server-Side) ---
  app.post('/api/ai/design-review', sensitiveLimiter, requireAuth, async (req: AuthRequest, res) => {
    try {
      const apiKey = process.env['GEMINI_API_KEY'];
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(503).json({
          error: 'AI Print Advisor is not configured on this server yet.',
        });
        return;
      }

      const schema = z.object({
        productName: z.string().max(160),
        material: z.string().max(160).default('Standard'),
        selectedColor: z.string().max(80),
        printingMethod: z.string().max(120),
        customText: z.string().max(240).default(''),
        textColor: z.string().max(30).default('#2E2B7A'),
        hasUploadedLogo: z.boolean().default(false),
        logoFileName: z.string().max(120).optional(),
        scale: z.number().default(100),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid design parameters for AI review.' });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = `You are a senior pre-press production engineer at Kompass Print & Zodiac Forms (India's B2B commercial printing and corporate gifting studio).
Review this live customer customization and return concise JSON ONLY with keys:
- "readinessScore": number (0 to 100)
- "contrastCheck": short string evaluating contrast of textColor (${parsed.data.textColor}) on product color (${parsed.data.selectedColor})
- "printMethodAdvice": short string validating whether "${parsed.data.printingMethod}" suits "${parsed.data.productName}" (${parsed.data.material})
- "placementTip": short pre-press tip considering artwork scale ${parsed.data.scale}% and logo file "${parsed.data.logoFileName ?? 'none'}"
- "suggestedTaglines": array of 3 crisp B2B corporate gift/print taglines (under 6 words each)

Context:
Product: ${parsed.data.productName}
Color: ${parsed.data.selectedColor}
Method: ${parsed.data.printingMethod}
Custom Text: "${parsed.data.customText || '(none)'}"
Logo Uploaded: ${parsed.data.hasUploadedLogo ? 'Yes' : 'No'}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const rawText = response.text ?? '{}';
      const review = JSON.parse(rawText);
      res.json({ review });
    } catch (error) {
      console.error('Gemini design review error:', error);
      res.status(502).json({ error: 'Unable to run AI pre-press review right now. Please retry.' });
    }
  });

  // ==================== PROTECTED ADMIN ROUTES ====================
  app.post('/api/admin/media/upload', requireAdmin, (req: AuthRequest, res) => {
    adminMediaUpload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Photo upload rejected.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Please select a PNG, JPG, or WEBP image file.' });
        return;
      }
      const safeName = path.basename(req.file.filename);
      res.status(201).json({
        url: `/media/${safeName}`,
        fileName: sanitizeFilename(req.file.originalname),
      });
    });
  });

  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    try {
      await ensureSeeded();
      const [analytics, recentOrders, allInquiries] = await Promise.all([
        getAdminAnalytics(),
        getOrdersWithItems(),
        db.select().from(inquiries).orderBy(desc(inquiries.createdAt)).limit(10),
      ]);
      res.json({
        analytics,
        recentOrders: recentOrders.slice(0, 12),
        recentInquiries: allInquiries,
      });
    } catch (error) {
      console.error('Admin overview error:', error);
      res.status(500).json({ error: 'Unable to load admin overview.' });
    }
  });

  // --- Admin Products CRUD ---
  app.get('/api/admin/products', requireAdmin, async (_req, res) => {
    try {
      const rows = await listProducts({ includeInactive: true });
      res.json({ products: rows });
    } catch (error) {
      console.error('Admin products error:', error);
      res.status(500).json({ error: 'Unable to load products.' });
    }
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    try {
      const parsed = productUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please provide valid product specifications.' });
        return;
      }
      const slug = parsed.data.slug
        ? slugify(parsed.data.slug)
        : `${slugify(parsed.data.name)}-${Date.now().toString().slice(-4)}`;
      let nextSortOrder = parsed.data.sortOrder;
      if (nextSortOrder === undefined) {
        const [{ maxSort }] = await db
          .select({ maxSort: sql<number>`coalesce(max(${products.sortOrder}), 0)::int` })
          .from(products);
        nextSortOrder = (maxSort ?? 0) + 1;
      }
      const [created] = await db
        .insert(products)
        .values({ ...parsed.data, sortOrder: nextSortOrder, slug })
        .returning();
      res.status(201).json({ product: created });
    } catch (error) {
      console.error('Admin create product error:', error);
      res.status(500).json({ error: 'Unable to create product (SKU or slug may already exist).' });
    }
  });

  app.put('/api/admin/products/reorder', requireAdmin, async (req, res) => {
    try {
      const schema = z.object({
        orderedIds: z.array(z.number().int().positive()).min(1).max(2000),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid product order payload.' });
        return;
      }
      const uniqueIds = Array.from(new Set(parsed.data.orderedIds));
      await db.transaction(async (tx) => {
        for (let idx = 0; idx < uniqueIds.length; idx += 1) {
          await tx
            .update(products)
            .set({ sortOrder: idx + 1, updatedAt: new Date() })
            .where(eq(products.id, uniqueIds[idx]));
        }
      });
      const updatedProducts = await listProducts({ includeInactive: true });
      res.json({ products: updatedProducts });
    } catch (error) {
      console.error('Admin reorder products error:', error);
      res.status(500).json({ error: 'Unable to save product sequence.' });
    }
  });

  app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const parsed = productUpsertSchema.partial().safeParse(req.body);
      if (!Number.isInteger(id) || !parsed.success) {
        res.status(400).json({ error: 'Invalid product update data.' });
        return;
      }
      const [updated] = await db
        .update(products)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(products.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: updated });
    } catch (error) {
      console.error('Admin update product error:', error);
      res.status(500).json({ error: 'Unable to update product.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      await db.delete(products).where(eq(products.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Admin delete product error:', error);
      res.status(500).json({ error: 'Unable to delete product (it may be linked to an existing order).' });
    }
  });

  // --- Admin Orders Management ---
  app.get('/api/admin/orders', requireAdmin, async (_req, res) => {
    try {
      const allOrders = await getOrdersWithItems();
      res.json({ orders: allOrders, stages: ORDER_WORKFLOW_STAGES });
    } catch (error) {
      console.error('Admin orders error:', error);
      res.status(500).json({ error: 'Unable to load orders.' });
    }
  });

  app.put('/api/admin/orders/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid order ID.' });
        return;
      }
      const [existing] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const schema = z.object({
        status: z.string().trim().min(2).max(80).optional(),
        paymentStatus: z.string().trim().min(2).max(80).optional(),
        internalNotes: z.string().max(2000).optional(),
        trackingNumber: z.string().max(120).optional(),
        statusNote: z.string().max(400).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid order update payload.' });
        return;
      }

      const nextHistory: OrderStatusEvent[] = [...(existing.statusHistory ?? [])];
      if (parsed.data.status && parsed.data.status !== existing.status) {
        nextHistory.push({
          status: parsed.data.status,
          note: parsed.data.statusNote || `Status updated to ${parsed.data.status}`,
          at: new Date().toISOString(),
          by: req.dbUser?.email ?? 'Admin',
        });
      }

      const [updated] = await db
        .update(orders)
        .set({
          ...(parsed.data.status ? { status: parsed.data.status } : {}),
          ...(parsed.data.paymentStatus ? { paymentStatus: parsed.data.paymentStatus } : {}),
          ...(parsed.data.internalNotes !== undefined ? { internalNotes: parsed.data.internalNotes } : {}),
          ...(parsed.data.trackingNumber !== undefined ? { trackingNumber: parsed.data.trackingNumber } : {}),
          statusHistory: nextHistory,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, id))
        .returning();

      res.json({ order: updated });
    } catch (error) {
      console.error('Admin order update error:', error);
      res.status(500).json({ error: 'Unable to update order.' });
    }
  });

  app.post('/api/admin/orders/:id/production-file', requireAdmin, (req: AuthRequest, res) => {
    adminProductionUpload.single('file')(req, res, async (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Please select a production or CDR file.' });
        return;
      }
      try {
        const orderId = Number(req.params.id);
        const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        const ext = path.extname(req.file.originalname).toLowerCase();
        const isCdr = ext === '.cdr';
        const [artwork] = await db
          .insert(artworkFiles)
          .values({
            userId: order.userId,
            originalFileName: sanitizeFilename(req.file.originalname),
            mimeType: req.file.mimetype || 'application/octet-stream',
            fileSizeBytes: req.file.size,
            fileCategory: isCdr ? 'cdr_file' : 'production_file',
            storageLocation: 'local_secure',
            storagePath: path.basename(req.file.filename),
            resolutionStatus: 'production_verified',
            colorProfile: isCdr ? 'CorelDRAW (.cdr) Master File' : 'Final Pre-Press Production File',
          })
          .returning();

        const [updatedOrder] = await db
          .update(orders)
          .set({
            ...(isCdr ? { cdrFileId: artwork.id } : { productionArtworkId: artwork.id }),
            updatedAt: new Date(),
          })
          .where(eq(orders.id, orderId))
          .returning();

        res.status(201).json({ artwork, order: updatedOrder });
      } catch (dbErr) {
        console.error('Production upload error:', dbErr);
        res.status(500).json({ error: 'Failed to attach production file to order.' });
      }
    });
  });

  // --- Admin Artwork & Designs Queue ---
  app.get('/api/admin/designs', requireAdmin, async (_req, res) => {
    try {
      const rows = await db
        .select({
          design: customDesigns,
          user: { id: users.id, name: users.name, email: users.email, companyName: users.companyName },
        })
        .from(customDesigns)
        .innerJoin(users, eq(customDesigns.userId, users.id))
        .orderBy(desc(customDesigns.updatedAt));
      res.json({ designs: rows });
    } catch (error) {
      console.error('Admin designs error:', error);
      res.status(500).json({ error: 'Unable to load customization queue.' });
    }
  });

  app.put('/api/admin/designs/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const approvalStatus = z
        .enum(['draft', 'changes_requested', 'approved'])
        .safeParse(req.body?.approvalStatus);
      if (!Number.isInteger(id) || !approvalStatus.success) {
        res.status(400).json({ error: 'Invalid approval status.' });
        return;
      }
      const [updated] = await db
        .update(customDesigns)
        .set({
          approvalStatus: approvalStatus.data,
          customerNotes: typeof req.body?.customerNotes === 'string' ? req.body.customerNotes : undefined,
          updatedAt: new Date(),
        })
        .where(eq(customDesigns.id, id))
        .returning();
      res.json({ design: updated });
    } catch (error) {
      console.error('Admin design update error:', error);
      res.status(500).json({ error: 'Unable to update design approval.' });
    }
  });

  app.get('/api/admin/artwork', requireAdmin, async (_req, res) => {
    try {
      const rows = await db.select().from(artworkFiles).orderBy(desc(artworkFiles.createdAt)).limit(100);
      res.json({ files: rows });
    } catch (error) {
      console.error('Admin artwork error:', error);
      res.status(500).json({ error: 'Unable to load artwork files.' });
    }
  });

  // --- Admin Banners CRUD ---
  app.get('/api/admin/banners', requireAdmin, async (_req, res) => {
    try {
      await ensureSeeded();
      const rows = await db.select().from(banners).orderBy(asc(banners.sortOrder), asc(banners.id));
      res.json({ banners: rows });
    } catch (error) {
      console.error('Admin banners error:', error);
      res.status(500).json({ error: 'Unable to load banners.' });
    }
  });

  app.post('/api/admin/banners', requireAdmin, async (req, res) => {
    try {
      const parsed = bannerUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please provide valid banner title and image URL.' });
        return;
      }
      const [created] = await db.insert(banners).values(parsed.data).returning();
      res.status(201).json({ banner: created });
    } catch (error) {
      console.error('Create banner error:', error);
      res.status(500).json({ error: 'Unable to create banner.' });
    }
  });

  app.put('/api/admin/banners/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const parsed = bannerUpsertSchema.partial().safeParse(req.body);
      if (!Number.isInteger(id) || !parsed.success) {
        res.status(400).json({ error: 'Invalid banner update.' });
        return;
      }
      const [updated] = await db
        .update(banners)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(banners.id, id))
        .returning();
      res.json({ banner: updated });
    } catch (error) {
      console.error('Update banner error:', error);
      res.status(500).json({ error: 'Unable to update banner.' });
    }
  });

  app.delete('/api/admin/banners/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(banners).where(eq(banners.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete banner error:', error);
      res.status(500).json({ error: 'Unable to delete banner.' });
    }
  });

  // --- Admin Clients CRUD ---
  app.get('/api/admin/clients', requireAdmin, async (_req, res) => {
    try {
      const rows = await getPublicClients();
      res.json({ clients: rows });
    } catch (error) {
      console.error('Admin clients error:', error);
      res.status(500).json({ error: 'Unable to load clients.' });
    }
  });

  app.post('/api/admin/clients', requireAdmin, async (req, res) => {
    try {
      const parsed = clientUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please enter a valid customer name, category, and logo image.' });
        return;
      }
      const [created] = await db.insert(clients).values(parsed.data).returning();
      res.status(201).json({ client: created });
    } catch (error) {
      console.error('Create client error:', error);
      res.status(500).json({ error: 'Unable to add happy customer.' });
    }
  });

  app.put('/api/admin/clients/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const parsed = clientUpsertSchema.safeParse(req.body);
      if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
        res.status(400).json({ error: 'Please provide valid customer name, category, and logo.' });
        return;
      }
      const [updated] = await db
        .update(clients)
        .set(parsed.data)
        .where(eq(clients.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Customer entry not found.' });
        return;
      }
      res.json({ client: updated });
    } catch (error) {
      console.error('Update client error:', error);
      res.status(500).json({ error: 'Unable to update happy customer.' });
    }
  });

  app.delete('/api/admin/clients/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid customer ID.' });
        return;
      }
      await db.delete(clients).where(eq(clients.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete client error:', error);
      res.status(500).json({ error: 'Unable to delete happy customer.' });
    }
  });

  // --- Admin Customers & Inquiries ---
  app.get('/api/admin/customers', requireAdmin, async (_req, res) => {
    try {
      const rows = await db.select().from(users).orderBy(desc(users.createdAt));
      res.json({ customers: rows });
    } catch (error) {
      console.error('Admin customers error:', error);
      res.status(500).json({ error: 'Unable to load customers.' });
    }
  });

  app.get('/api/admin/inquiries', requireAdmin, async (_req, res) => {
    try {
      const rows = await db.select().from(inquiries).orderBy(desc(inquiries.createdAt));
      res.json({ inquiries: rows });
    } catch (error) {
      console.error('Admin inquiries error:', error);
      res.status(500).json({ error: 'Unable to load inquiries.' });
    }
  });

  app.put('/api/admin/inquiries/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const status = z.enum(['new', 'contacted', 'quoted', 'closed']).safeParse(req.body?.status);
      if (!Number.isInteger(id) || !status.success) {
        res.status(400).json({ error: 'Invalid inquiry status.' });
        return;
      }
      const [updated] = await db
        .update(inquiries)
        .set({ status: status.data })
        .where(eq(inquiries.id, id))
        .returning();
      res.json({ inquiry: updated });
    } catch (error) {
      console.error('Update inquiry error:', error);
      res.status(500).json({ error: 'Unable to update inquiry.' });
    }
  });

  // --- Admin Coupons ---
  app.get('/api/admin/coupons', requireAdmin, async (_req, res) => {
    try {
      const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
      res.json({ coupons: rows });
    } catch (error) {
      console.error('Admin coupons error:', error);
      res.status(500).json({ error: 'Unable to load coupons.' });
    }
  });

  app.post('/api/admin/coupons', requireAdmin, async (req, res) => {
    try {
      const parsed = couponUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid coupon details.' });
        return;
      }
      const [created] = await db
        .insert(coupons)
        .values({ ...parsed.data, code: parsed.data.code.toUpperCase() })
        .returning();
      res.status(201).json({ coupon: created });
    } catch (error) {
      console.error('Create coupon error:', error);
      res.status(500).json({ error: 'Unable to create coupon.' });
    }
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, async (req, res) => {
    try {
      await db.delete(coupons).where(eq(coupons.id, Number(req.params.id)));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete coupon error:', error);
      res.status(500).json({ error: 'Unable to delete coupon.' });
    }
  });

  // --- Admin Editable Site Content & Contact Info ---
  app.get('/api/admin/settings', requireAdmin, async (_req, res) => {
    try {
      const settings = await getAllSettingsMap();
      res.json({ settings });
    } catch (error) {
      console.error('Admin settings error:', error);
      res.status(500).json({ error: 'Unable to load settings.' });
    }
  });

  app.put('/api/admin/settings/:key', requireAdmin, async (req, res) => {
    try {
      const key = String(req.params.key).trim();
      if (!['contact', 'about', 'hero', 'payments'].includes(key)) {
        res.status(400).json({ error: 'Unsupported settings group.' });
        return;
      }
      let value = req.body?.value;
      if (!value || typeof value !== 'object') {
        res.status(400).json({ error: 'Settings payload must be an object.' });
        return;
      }
      if (key === 'payments') {
        const parsedPayments = paymentsSettingsSchema.safeParse(value);
        if (!parsedPayments.success) {
          res.status(400).json({
            error:
              parsedPayments.error.issues[0]?.message ||
              'Please enter valid UPI IDs (e.g. 8560001177@ptaxis).',
          });
          return;
        }
        value = parsedPayments.data;
      }
      const [saved] = await db
        .insert(siteSettings)
        .values({ key, value, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: { value, updatedAt: new Date() },
        })
        .returning();
      res.json({ setting: saved });
    } catch (error) {
      console.error('Update settings error:', error);
      res.status(500).json({ error: 'Unable to save website settings.' });
    }
  });

  // ==================== VITE DEV / PROD STATIC SERVING ====================
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kompass Print & Zodiac Forms server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
