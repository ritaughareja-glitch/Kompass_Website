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

export interface Product {
  id: number;
  slug: string;
  sku: string;
  name: string;
  subtitle: string;
  description: string;
  brand: 'Kompass Print' | 'Zodiac Forms' | 'Both';
  category: 'Printing' | 'Corporate Gifting' | 'Branding';
  subcategory: string;
  images: string[];
  colors: ProductColorOption[];
  sizes: string[];
  material: string;
  moq: number;
  quantityOptions: number[];
  pricingModel: 'fixed' | 'tiered' | 'quotation';
  basePrice: number;
  pricingTiers: PricingTier[];
  customizable: boolean;
  printingMethods: string[];
  productionTime: string;
  shippingInfo: string;
  printAreaMm: string;
  status: 'active' | 'draft' | 'out_of_stock';
  isFeatured: boolean;
  isTrending: boolean;
  isBestseller: boolean;
  sortOrder: number;
}

export interface Banner {
  id: number;
  title: string;
  subtitle: string;
  badgeText: string;
  badgeTone: 'primary' | 'secondary' | 'tertiary' | 'zodiac';
  imageUrl: string;
  linkUrl: string;
  sortOrder: number;
  enabled: boolean;
}

export interface ClientTestimonial {
  id: number;
  name: string;
  industry: string;
  logoUrl: string;
  testimonial: string;
  contactPerson: string;
  contactRole: string;
  featured: boolean;
}

export interface Coupon {
  id: number;
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  name: string;
  phone: string;
  companyName: string;
  gstin: string;
  address: string;
  role: 'customer' | 'admin';
  createdAt?: string;
}

export interface ArtworkFile {
  id: number;
  userId: number | null;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  fileCategory: string;
  storageLocation: 'local_secure' | 'google_drive';
  storagePath: string;
  driveFileId: string | null;
  driveWebViewLink: string | null;
  dpiWidth: number | null;
  dpiHeight: number | null;
  resolutionStatus: string;
  colorProfile: string;
  createdAt: string;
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

export interface CustomDesign {
  id: number;
  userId: number;
  productId: number;
  productName: string;
  selectedColor: string;
  selectedSize: string;
  quantity: number;
  printingMethod: string;
  customText: string;
  textColor: string;
  fontFamily: string;
  productView: 'front' | 'back' | 'angle';
  params: DesignParams;
  originalArtworkId: number | null;
  mockupDataUrl: string | null;
  driveMockupFileId: string | null;
  approvalStatus: 'draft' | 'changes_requested' | 'approved';
  customerNotes: string;
  unitPrice: number;
  createdAt: string;
  updatedAt: string;
}

export interface CartItemWithDetails {
  cartItem: {
    id: number;
    userId: number;
    productId: number;
    designId: number | null;
    quantity: number;
    selectedColor: string;
    selectedSize: string;
    printingMethod: string;
    unitPrice: number;
  };
  product: Product;
  design: CustomDesign | null;
}

export interface OrderStatusEvent {
  status: string;
  note: string;
  at: string;
  by: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number | null;
  designId: number | null;
  productName: string;
  sku: string;
  brand: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  selectedColor: string;
  selectedSize: string;
  printingMethod: string;
  artworkFileName: string;
  mockupApproved: boolean;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  userId: number;
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  gstin: string;
  deliveryAddress: string;
  city: string;
  state: string;
  pincode: string;
  brandDivision: string;
  orderType: 'standard' | 'quotation';
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  razorpayOrderId: string | null;
  couponCode: string | null;
  discountAmount: number;
  subtotal: number;
  gstAmount: number;
  shippingAmount: number;
  totalPayable: number;
  internalNotes: string;
  trackingNumber: string;
  productionArtworkId: number | null;
  cdrFileId: number | null;
  statusHistory: OrderStatusEvent[];
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface InquiryRecord {
  id: number;
  type: 'contact' | 'quotation' | 'newsletter' | 'sample';
  name: string;
  email: string;
  phone: string;
  companyName: string;
  productInterest: string;
  quantity: string;
  message: string;
  status: string;
  createdAt: string;
}

export interface SiteSettingsMap {
  contact: {
    businessName: string;
    domain: string;
    address: string;
    phone: string;
    whatsappNumber: string;
    email: string;
    supportEmail: string;
    businessHours: string;
    cities: string;
    mapsQuery: string;
    gstin: string;
  };
  about: {
    headline: string;
    story: string;
    kompassMission: string;
    zodiacMission: string;
    stats: { label: string; value: string }[];
  };
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    trustLine: string;
  };
  payments: {
    upiOnly: boolean;
    kompassUpiId: string;
    kompassPayeeName: string;
    zodiacUpiId: string;
    zodiacPayeeName: string;
    upiNote: string;
  };
}

export interface UpiPaymentPayload {
  brand: 'Kompass Print' | 'Zodiac Forms';
  upiId: string;
  payeeName: string;
  amount: number;
  upiUri: string;
  note: string;
  utrReference?: string | null;
}

export interface BootstrapPayload {
  brandAssets: Record<string, string>;
  banners: Banner[];
  clients: ClientTestimonial[];
  settings: SiteSettingsMap;
  coupons: Coupon[];
  categoryCounts: Record<string, number>;
  featuredProducts: Product[];
  bestsellerProducts: Product[];
  trendingProducts: Product[];
  products: Product[];
}

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function computeTierUnitPriceClient(product: Product, qty: number): number {
  if (!product.pricingTiers || product.pricingTiers.length === 0) return product.basePrice;
  const sorted = [...product.pricingTiers].sort((a, b) => a.minQty - b.minQty);
  let price = product.basePrice;
  for (const tier of sorted) {
    if (qty >= tier.minQty && (tier.maxQty === null || qty <= tier.maxQty)) {
      price = tier.unitPrice;
    } else if (qty >= tier.minQty && tier.maxQty === null) {
      price = tier.unitPrice;
    }
  }
  return price;
}
