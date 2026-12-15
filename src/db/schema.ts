import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface ProductColorOption {
  name: string;
  hex: string;
}

export interface PricingTier {
  minQty: number;
  maxQty: number | null;
  unitPrice: number;
  savingsLabel: string;
}

export interface DesignParams {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  bleedMm: number;
  safeAreaMm: number;
  opacity: number;
}

export interface OrderStatusEvent {
  status: string;
  note: string;
  at: string;
  by: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  companyName: text('company_name').notNull().default(''),
  gstin: text('gstin').notNull().default(''),
  address: text('address').notNull().default(''),
  role: text('role').notNull().default('customer'), // 'customer' | 'admin'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  sku: text('sku').notNull().unique(),
  name: text('name').notNull(),
  subtitle: text('subtitle').notNull(),
  description: text('description').notNull(),
  brand: text('brand').notNull(), // 'Kompass Print' | 'Zodiac Forms' | 'Both'
  category: text('category').notNull(), // 'Printing' | 'Corporate Gifting' | 'Branding'
  subcategory: text('subcategory').notNull(),
  images: jsonb('images').$type<string[]>().notNull().default([]),
  colors: jsonb('colors').$type<ProductColorOption[]>().notNull().default([]),
  sizes: jsonb('sizes').$type<string[]>().notNull().default([]),
  material: text('material').notNull().default('Standard Commercial Grade'),
  moq: integer('moq').notNull().default(25),
  quantityOptions: jsonb('quantity_options').$type<number[]>().notNull().default([25, 50, 100, 250, 500]),
  pricingModel: text('pricing_model').notNull().default('tiered'), // 'fixed' | 'tiered' | 'quotation'
  basePrice: integer('base_price').notNull().default(250),
  pricingTiers: jsonb('pricing_tiers').$type<PricingTier[]>().notNull().default([]),
  customizable: boolean('customizable').notNull().default(true),
  printingMethods: jsonb('printing_methods').$type<string[]>().notNull().default([]),
  productionTime: text('production_time').notNull().default('3–5 Business Days'),
  shippingInfo: text('shipping_info').notNull().default('Pan-India B2B Courier & Freight · Free above ₹15,000'),
  printAreaMm: text('print_area_mm').notNull().default('85mm × 60mm'),
  status: text('status').notNull().default('active'), // 'active' | 'draft' | 'out_of_stock'
  isFeatured: boolean('is_featured').notNull().default(false),
  isTrending: boolean('is_trending').notNull().default(false),
  isBestseller: boolean('is_bestseller').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const artworkFiles = pgTable('artwork_files', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  originalFileName: text('original_file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  fileCategory: text('file_category').notNull(), // 'original_logo' | 'original_artwork' | 'generated_mockup' | 'approved_proof' | 'production_file' | 'cdr_file'
  storageLocation: text('storage_location').notNull().default('local_secure'), // 'local_secure' | 'google_drive'
  storagePath: text('storage_path').notNull(),
  driveFileId: text('drive_file_id'),
  driveWebViewLink: text('drive_web_view_link'),
  dpiWidth: integer('dpi_width'),
  dpiHeight: integer('dpi_height'),
  resolutionStatus: text('resolution_status').notNull().default('print_ready'),
  colorProfile: text('color_profile').notNull().default('CMYK / 300 DPI Checked'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customDesigns = pgTable('custom_designs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id)
    .notNull(),
  productName: text('product_name').notNull(),
  selectedColor: text('selected_color').notNull().default('Pure White'),
  selectedSize: text('selected_size').notNull().default('Standard'),
  quantity: integer('quantity').notNull().default(100),
  printingMethod: text('printing_method').notNull().default('HD Sublimation'),
  customText: text('custom_text').notNull().default(''),
  textColor: text('text_color').notNull().default('#2E2B7A'),
  fontFamily: text('font_family').notNull().default('Raleway'),
  productView: text('product_view').notNull().default('front'),
  params: jsonb('params')
    .$type<DesignParams>()
    .notNull()
    .default({ x: 0, y: 0, scale: 100, rotation: 0, bleedMm: 3, safeAreaMm: 5, opacity: 100 }),
  originalArtworkId: integer('original_artwork_id').references(() => artworkFiles.id),
  mockupDataUrl: text('mockup_data_url'),
  driveMockupFileId: text('drive_mockup_file_id'),
  approvalStatus: text('approval_status').notNull().default('draft'), // 'draft' | 'changes_requested' | 'approved'
  customerNotes: text('customer_notes').notNull().default(''),
  unitPrice: integer('unit_price').notNull().default(210),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const cartItems = pgTable('cart_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id)
    .notNull(),
  designId: integer('design_id').references(() => customDesigns.id),
  quantity: integer('quantity').notNull().default(25),
  selectedColor: text('selected_color').notNull().default('Standard'),
  selectedSize: text('selected_size').notNull().default('Standard'),
  printingMethod: text('printing_method').notNull().default('Standard Print'),
  unitPrice: integer('unit_price').notNull().default(250),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
  discountType: text('discount_type').notNull().default('percent'), // 'percent' | 'flat'
  discountValue: integer('discount_value').notNull(),
  minOrderAmount: integer('min_order_amount').notNull().default(0),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  companyName: text('company_name').notNull(),
  contactName: text('contact_name').notNull(),
  contactEmail: text('contact_email').notNull(),
  contactPhone: text('contact_phone').notNull(),
  gstin: text('gstin').notNull().default(''),
  deliveryAddress: text('delivery_address').notNull(),
  city: text('city').notNull().default('Mumbai'),
  state: text('state').notNull().default('Maharashtra'),
  pincode: text('pincode').notNull().default('400093'),
  brandDivision: text('brand_division').notNull().default('Kompass Print'),
  orderType: text('order_type').notNull().default('standard'), // 'standard' | 'quotation'
  status: text('status').notNull().default('New Order'),
  paymentMethod: text('payment_method').notNull().default('Corporate NEFT/RTGS'),
  paymentStatus: text('payment_status').notNull().default('Payment Pending'),
  razorpayOrderId: text('razorpay_order_id'),
  couponCode: text('coupon_code'),
  discountAmount: integer('discount_amount').notNull().default(0),
  subtotal: integer('subtotal').notNull().default(0),
  gstAmount: integer('gst_amount').notNull().default(0),
  shippingAmount: integer('shipping_amount').notNull().default(0),
  totalPayable: integer('total_payable').notNull().default(0),
  internalNotes: text('internal_notes').notNull().default(''),
  trackingNumber: text('tracking_number').notNull().default(''),
  productionArtworkId: integer('production_artwork_id').references(() => artworkFiles.id),
  cdrFileId: integer('cdr_file_id').references(() => artworkFiles.id),
  statusHistory: jsonb('status_history').$type<OrderStatusEvent[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id),
  designId: integer('design_id').references(() => customDesigns.id),
  productName: text('product_name').notNull(),
  sku: text('sku').notNull(),
  brand: text('brand').notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(),
  lineTotal: integer('line_total').notNull(),
  selectedColor: text('selected_color').notNull().default('Standard'),
  selectedSize: text('selected_size').notNull().default('Standard'),
  printingMethod: text('printing_method').notNull().default('Standard'),
  artworkFileName: text('artwork_file_name').notNull().default(''),
  mockupApproved: boolean('mockup_approved').notNull().default(false),
});

export const banners = pgTable('banners', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull(),
  badgeText: text('badge_text').notNull(),
  badgeTone: text('badge_tone').notNull().default('primary'), // 'primary' | 'secondary' | 'tertiary' | 'zodiac'
  imageUrl: text('image_url').notNull(),
  linkUrl: text('link_url').notNull().default('/products'),
  sortOrder: integer('sort_order').notNull().default(0),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const clients = pgTable('clients', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  industry: text('industry').notNull(),
  logoUrl: text('logo_url').notNull().default(''),
  testimonial: text('testimonial').notNull().default(''),
  contactPerson: text('contact_person').notNull().default(''),
  contactRole: text('contact_role').notNull().default(''),
  featured: boolean('featured').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const inquiries = pgTable('inquiries', {
  id: serial('id').primaryKey(),
  type: text('type').notNull().default('contact'), // 'contact' | 'quotation' | 'newsletter' | 'sample'
  name: text('name').notNull().default(''),
  email: text('email').notNull(),
  phone: text('phone').notNull().default(''),
  companyName: text('company_name').notNull().default(''),
  productInterest: text('product_interest').notNull().default(''),
  quantity: text('quantity').notNull().default(''),
  message: text('message').notNull().default(''),
  status: text('status').notNull().default('new'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// --- Relations ---
export const usersRelations = relations(users, ({ many }) => ({
  designs: many(customDesigns),
  orders: many(orders),
  cartItems: many(cartItems),
  artworkFiles: many(artworkFiles),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
}));
