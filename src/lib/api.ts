import { authFetch } from './firebase';
import type {
  ArtworkFile,
  Banner,
  BootstrapPayload,
  CartItemWithDetails,
  ClientTestimonial,
  Coupon,
  CustomDesign,
  InquiryRecord,
  OrderRecord,
  Product,
  SiteSettingsMap,
  UserProfile,
} from '../types';

async function parseJson<T>(resp: Response): Promise<T> {
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${resp.status})`);
  }
  return data as T;
}

export const api = {
  // Public
  async getBootstrap(): Promise<BootstrapPayload> {
    return parseJson(await fetch('/api/bootstrap'));
  },
  async listProducts(params: Record<string, string | undefined>): Promise<{ products: Product[] }> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v) qs.set(k, v);
    }
    return parseJson(await fetch(`/api/products?${qs.toString()}`));
  },
  async getProduct(slugOrId: string): Promise<{ product: Product; related: Product[] }> {
    return parseJson(await fetch(`/api/products/${encodeURIComponent(slugOrId)}`));
  },
  async trackOrder(orderNumber: string): Promise<{ order: any; stages: string[] }> {
    return parseJson(await fetch(`/api/orders/track/${encodeURIComponent(orderNumber)}`));
  },
  async submitInquiry(payload: Record<string, unknown>): Promise<{ inquiry: InquiryRecord; message: string }> {
    return parseJson(
      await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async validateCoupon(code: string, subtotal: number): Promise<{ coupon: Coupon; discount: number }> {
    return parseJson(
      await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal }),
      }),
    );
  },

  // Authenticated Customer
  async getMe(): Promise<{ user: UserProfile }> {
    return parseJson(await authFetch('/api/me'));
  },
  async updateMe(payload: Partial<UserProfile>): Promise<{ user: UserProfile }> {
    return parseJson(
      await authFetch('/api/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async getCart(): Promise<{ items: CartItemWithDetails[] }> {
    return parseJson(await authFetch('/api/cart'));
  },
  async addToCart(payload: {
    productId: number;
    designId?: number | null;
    quantity: number;
    selectedColor: string;
    selectedSize: string;
    printingMethod: string;
  }): Promise<{ items: CartItemWithDetails[] }> {
    return parseJson(
      await authFetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async updateCartItem(id: number, quantity: number): Promise<{ items: CartItemWithDetails[] }> {
    return parseJson(
      await authFetch(`/api/cart/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity }),
      }),
    );
  },
  async removeCartItem(id: number): Promise<{ items: CartItemWithDetails[] }> {
    return parseJson(await authFetch(`/api/cart/${id}`, { method: 'DELETE' }));
  },
  async uploadArtwork(file: File, fileCategory: 'original_logo' | 'original_artwork', dpiWidth?: number, dpiHeight?: number): Promise<{ artwork: ArtworkFile }> {
    const form = new FormData();
    form.append('file', file);
    form.append('fileCategory', fileCategory);
    if (dpiWidth) form.append('dpiWidth', String(dpiWidth));
    if (dpiHeight) form.append('dpiHeight', String(dpiHeight));
    return parseJson(await authFetch('/api/artwork/upload', { method: 'POST', body: form }));
  },
  async registerDriveArtwork(payload: {
    originalFileName: string;
    mimeType: string;
    fileSizeBytes: number;
    fileCategory: 'original_logo' | 'original_artwork' | 'generated_mockup' | 'approved_proof';
    driveFileId: string;
    driveWebViewLink?: string;
  }): Promise<{ artwork: ArtworkFile }> {
    return parseJson(
      await authFetch('/api/artwork/register-drive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async listArtwork(): Promise<{ files: ArtworkFile[] }> {
    return parseJson(await authFetch('/api/artwork'));
  },
  async downloadArtworkBlob(id: number): Promise<Blob> {
    const resp = await authFetch(`/api/artwork/${id}/download`);
    if (!resp.ok) throw new Error('Unable to download artwork file.');
    return resp.blob();
  },
  async listDesigns(): Promise<{ designs: CustomDesign[] }> {
    return parseJson(await authFetch('/api/designs'));
  },
  async saveDesign(payload: Record<string, unknown>, existingId?: number | null): Promise<{ design: CustomDesign }> {
    const url = existingId ? `/api/designs/${existingId}` : '/api/designs';
    const method = existingId ? 'PUT' : 'POST';
    return parseJson(
      await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async listMyOrders(): Promise<{ orders: OrderRecord[]; stages: string[] }> {
    return parseJson(await authFetch('/api/orders'));
  },
  async placeOrder(
    payload: Record<string, unknown>,
  ): Promise<{ order: OrderRecord; upiPayment: import('../types').UpiPaymentPayload }> {
    return parseJson(
      await authFetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async submitUpiReference(
    orderId: number,
    utrReference: string,
  ): Promise<{ order: OrderRecord }> {
    return parseJson(
      await authFetch(`/api/orders/${orderId}/upi-reference`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ utrReference }),
      }),
    );
  },
  async requestAiDesignReview(payload: Record<string, unknown>): Promise<{
    review: {
      readinessScore: number;
      contrastCheck: string;
      printMethodAdvice: string;
      placementTip: string;
      suggestedTaglines: string[];
    };
  }> {
    return parseJson(
      await authFetch('/api/ai/design-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },

  // Admin
  async adminUploadMedia(file: File): Promise<{ url: string; fileName: string }> {
    const form = new FormData();
    form.append('file', file);
    return parseJson(await authFetch('/api/admin/media/upload', { method: 'POST', body: form }));
  },
  async getAdminOverview(): Promise<{
    analytics: Record<string, number>;
    recentOrders: OrderRecord[];
    recentInquiries: InquiryRecord[];
  }> {
    return parseJson(await authFetch('/api/admin/overview'));
  },
  async adminListProducts(): Promise<{ products: Product[] }> {
    return parseJson(await authFetch('/api/admin/products'));
  },
  async adminSaveProduct(payload: Record<string, unknown>, id?: number): Promise<{ product: Product }> {
    return parseJson(
      await authFetch(id ? `/api/admin/products/${id}` : '/api/admin/products', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async adminDeleteProduct(id: number): Promise<void> {
    await parseJson(await authFetch(`/api/admin/products/${id}`, { method: 'DELETE' }));
  },
  async adminReorderProducts(orderedIds: number[]): Promise<{ products: Product[] }> {
    return parseJson(
      await authFetch('/api/admin/products/reorder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds }),
      }),
    );
  },
  async adminListOrders(): Promise<{ orders: OrderRecord[]; stages: string[] }> {
    return parseJson(await authFetch('/api/admin/orders'));
  },
  async adminUpdateOrder(id: number, payload: Record<string, unknown>): Promise<{ order: OrderRecord }> {
    return parseJson(
      await authFetch(`/api/admin/orders/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async adminUploadProductionFile(orderId: number, file: File): Promise<{ artwork: ArtworkFile; order: OrderRecord }> {
    const form = new FormData();
    form.append('file', file);
    return parseJson(
      await authFetch(`/api/admin/orders/${orderId}/production-file`, { method: 'POST', body: form }),
    );
  },
  async adminListDesigns(): Promise<{ designs: { design: CustomDesign; user: any }[] }> {
    return parseJson(await authFetch('/api/admin/designs'));
  },
  async adminUpdateDesign(id: number, approvalStatus: string, customerNotes?: string): Promise<{ design: CustomDesign }> {
    return parseJson(
      await authFetch(`/api/admin/designs/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approvalStatus, customerNotes }),
      }),
    );
  },
  async adminListArtwork(): Promise<{ files: ArtworkFile[] }> {
    return parseJson(await authFetch('/api/admin/artwork'));
  },
  async adminListBanners(): Promise<{ banners: Banner[] }> {
    return parseJson(await authFetch('/api/admin/banners'));
  },
  async adminSaveBanner(payload: Record<string, unknown>, id?: number): Promise<{ banner: Banner }> {
    return parseJson(
      await authFetch(id ? `/api/admin/banners/${id}` : '/api/admin/banners', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async adminDeleteBanner(id: number): Promise<void> {
    await parseJson(await authFetch(`/api/admin/banners/${id}`, { method: 'DELETE' }));
  },
  async adminListClients(): Promise<{ clients: ClientTestimonial[] }> {
    return parseJson(await authFetch('/api/admin/clients'));
  },
  async adminAddClient(payload: Record<string, unknown>): Promise<{ client: ClientTestimonial }> {
    return parseJson(
      await authFetch('/api/admin/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async adminUpdateClient(
    id: number,
    payload: Record<string, unknown>,
  ): Promise<{ client: ClientTestimonial }> {
    return parseJson(
      await authFetch(`/api/admin/clients/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async adminDeleteClient(id: number): Promise<void> {
    await parseJson(await authFetch(`/api/admin/clients/${id}`, { method: 'DELETE' }));
  },
  async adminListCustomers(): Promise<{ customers: UserProfile[] }> {
    return parseJson(await authFetch('/api/admin/customers'));
  },
  async adminListInquiries(): Promise<{ inquiries: InquiryRecord[] }> {
    return parseJson(await authFetch('/api/admin/inquiries'));
  },
  async adminUpdateInquiry(id: number, status: string): Promise<{ inquiry: InquiryRecord }> {
    return parseJson(
      await authFetch(`/api/admin/inquiries/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }),
    );
  },
  async adminListCoupons(): Promise<{ coupons: Coupon[] }> {
    return parseJson(await authFetch('/api/admin/coupons'));
  },
  async adminAddCoupon(payload: Record<string, unknown>): Promise<{ coupon: Coupon }> {
    return parseJson(
      await authFetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  },
  async adminDeleteCoupon(id: number): Promise<void> {
    await parseJson(await authFetch(`/api/admin/coupons/${id}`, { method: 'DELETE' }));
  },
  async adminGetSettings(): Promise<{ settings: SiteSettingsMap }> {
    return parseJson(await authFetch('/api/admin/settings'));
  },
  async adminSaveSettings(key: string, value: Record<string, unknown>): Promise<void> {
    await parseJson(
      await authFetch(`/api/admin/settings/${encodeURIComponent(key)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value }),
      }),
    );
  },
};
