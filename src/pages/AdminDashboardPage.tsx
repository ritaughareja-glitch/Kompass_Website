import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  Download,
  FileCheck2,
  GripVertical,
  Image as ImageIcon,
  LayoutGrid,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Settings,
  ShieldAlert,
  Star,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { exportGstInvoicePdf } from '../lib/pdf-export';
import {
  formatINR,
  type ArtworkFile,
  type Banner,
  type ClientTestimonial,
  type Coupon,
  type CustomDesign,
  type InquiryRecord,
  type OrderRecord,
  type Product,
  type SiteSettingsMap,
  type UserProfile,
} from '../types';

export type AdminSection =
  | 'overview'
  | 'products'
  | 'orders'
  | 'artwork'
  | 'banners'
  | 'clients'
  | 'inquiries'
  | 'settings';

interface AdminDashboardPageProps {
  activeSection: AdminSection;
  navigate: (to: string) => void;
  user: UserProfile | null;
  onStorefrontDataChanged: () => Promise<void>;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  activeSection,
  navigate,
  user,
  onStorefrontDataChanged,
}) => {
  const section = activeSection;
  const [analytics, setAnalytics] = useState<Record<string, number>>({});
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [stages, setStages] = useState<string[]>([]);
  const [designs, setDesigns] = useState<{ design: CustomDesign; user: any }[]>([]);
  const [artworkFiles, setArtworkFiles] = useState<ArtworkFile[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [clients, setClients] = useState<ClientTestimonial[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [settings, setSettings] = useState<SiteSettingsMap | null>(null);

  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [productBrandFilter, setProductBrandFilter] = useState<'All' | 'Kompass Print' | 'Zodiac Forms' | 'Both'>('All');
  const [uploadingProductPhoto, setUploadingProductPhoto] = useState(false);
  const [productImageUrlInput, setProductImageUrlInput] = useState('');
  const [reorderingProducts, setReorderingProducts] = useState(false);
  const [dragProductId, setDragProductId] = useState<number | null>(null);
  const [dragOverProductId, setDragOverProductId] = useState<number | null>(null);

  const [editingBannerId, setEditingBannerId] = useState<number | null>(null);
  const [uploadingBannerPhoto, setUploadingBannerPhoto] = useState(false);
  const [newBanner, setNewBanner] = useState({
    title: '',
    subtitle: '',
    badgeText: 'New Offer',
    badgeTone: 'primary' as 'primary' | 'secondary' | 'tertiary' | 'zodiac',
    imageUrl: '',
    linkUrl: '/products',
    sortOrder: 5,
    enabled: true,
  });
  const HAPPY_CUSTOMER_CATEGORIES = [
    'Banking & Finance',
    'IT & Corporate',
    'Healthcare & Pharma',
    'Manufacturing & Logistics',
    'Education & Institutes',
    'Hospitality & Retail',
    'Real Estate & Infrastructure',
    'Government & PSU',
    'Printing & Packaging',
  ];
  const [editingClientId, setEditingClientId] = useState<number | null>(null);
  const [uploadingClientLogo, setUploadingClientLogo] = useState(false);
  const [newClient, setNewClient] = useState({
    name: '',
    industry: 'IT & Corporate',
    logoUrl: '',
    testimonial: '',
    contactPerson: '',
    contactRole: '',
  });
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discountType: 'percent' as 'percent' | 'flat',
    discountValue: 10,
    minOrderAmount: 5000,
  });

  const loadAll = useCallback(async () => {
    try {
      const [ov, pr, or, de, ar, ba, cl, cu, inq, cp, st] = await Promise.all([
        api.getAdminOverview(),
        api.adminListProducts(),
        api.adminListOrders(),
        api.adminListDesigns(),
        api.adminListArtwork(),
        api.adminListBanners(),
        api.adminListClients(),
        api.adminListCustomers(),
        api.adminListInquiries(),
        api.adminListCoupons(),
        api.adminGetSettings(),
      ]);
      setAnalytics(ov.analytics);
      setProducts(pr.products);
      setOrders(or.orders);
      setStages(or.stages);
      setDesigns(de.designs);
      setArtworkFiles(ar.files);
      setBanners(ba.banners);
      setClients(cl.clients);
      setCustomers(cu.customers);
      setInquiries(inq.inquiries);
      setCoupons(cp.coupons);
      setSettings(st.settings);
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load admin operations data.',
      });
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAll();
    }
  }, [user, loadAll]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#9B1C1C]/30 bg-white p-8 shadow-xs">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#9B1C1C]" />
          <h1 className="mt-3 font-serif-display text-2xl font-bold text-[#111827]">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            Sign in with a verified Kompass Print / Zodiac Forms administrator Google account to
            access catalog, order, artwork, and content controls.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login?next=/admin')}
            className="mt-5 rounded-xl bg-[#2E2B7A] px-6 py-3 text-sm font-bold text-white"
          >
            Sign In as Administrator
          </button>
        </div>
      </div>
    );
  }

  const handleProductPhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !editingProduct) return;
    setUploadingProductPhoto(true);
    setToast(null);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const res = await api.adminUploadMedia(file);
        uploadedUrls.push(res.url);
      }
      setEditingProduct((prev) =>
        prev
          ? {
              ...prev,
              images: [...(prev.images || []).filter(Boolean), ...uploadedUrls],
            }
          : prev,
      );
      setToast({
        type: 'ok',
        text: `Uploaded ${uploadedUrls.length} product photo${uploadedUrls.length > 1 ? 's' : ''}.`,
      });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Photo upload failed. Use PNG, JPG, or WEBP up to 8 MB.',
      });
    } finally {
      setUploadingProductPhoto(false);
    }
  };

  const handleBannerPhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingBannerPhoto(true);
    setToast(null);
    try {
      const res = await api.adminUploadMedia(file);
      setNewBanner((prev) => ({ ...prev, imageUrl: res.url }));
      setToast({ type: 'ok', text: `Uploaded banner photo (${file.name}).` });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Banner upload failed.',
      });
    } finally {
      setUploadingBannerPhoto(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const cleanImages = (editingProduct.images || []).map((u) => u.trim()).filter(Boolean);
    if (cleanImages.length === 0) {
      setToast({
        type: 'err',
        text: 'Please upload at least one product photo (or add a valid photo URL) before saving.',
      });
      return;
    }
    try {
      const selectedBrand: 'Kompass Print' | 'Zodiac Forms' | 'Both' =
        editingProduct.brand === 'Zodiac Forms'
          ? 'Zodiac Forms'
          : editingProduct.brand === 'Both'
            ? 'Both'
            : 'Kompass Print';

      const payload = {
        name: editingProduct.name || 'New Product',
        sku: editingProduct.sku || `KP-NEW-${Date.now().toString().slice(-4)}`,
        subtitle: editingProduct.subtitle || 'Custom B2B Print Product',
        description: editingProduct.description || 'Commercial B2B production line.',
        brand: selectedBrand,
        category: editingProduct.category || 'Printing',
        subcategory: editingProduct.subcategory || 'Visiting Cards',
        images: cleanImages,
        material: editingProduct.material || 'Commercial Grade',
        moq: Number(editingProduct.moq) || 25,
        pricingModel: editingProduct.pricingModel || 'tiered',
        basePrice: Number(editingProduct.basePrice) || 250,
        customizable: editingProduct.customizable ?? true,
        productionTime: editingProduct.productionTime || '3–5 Business Days',
        shippingInfo: editingProduct.shippingInfo || 'Pan-India B2B Courier',
        status: editingProduct.status || 'active',
        isFeatured: Boolean(editingProduct.isFeatured),
        isTrending: Boolean(editingProduct.isTrending),
        isBestseller: Boolean(editingProduct.isBestseller),
      };
      await api.adminSaveProduct(payload, editingProduct.id);
      setEditingProduct(null);
      setProductImageUrlInput('');
      await loadAll();
      await onStorefrontDataChanged();
      setToast({
        type: 'ok',
        text: `Saved "${payload.name}" under ${
          selectedBrand === 'Both' ? 'Kompass Print & Zodiac Forms' : selectedBrand
        }.`,
      });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Save product failed.' });
    }
  };

  const handleOrderUpdate = async (orderId: number, patch: Record<string, unknown>) => {
    try {
      await api.adminUpdateOrder(orderId, patch);
      await loadAll();
      setToast({ type: 'ok', text: 'Order updated.' });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Order update failed.' });
    }
  };

  const handleProductionUpload = async (orderId: number, file: File) => {
    try {
      const res = await api.adminUploadProductionFile(orderId, file);
      await loadAll();
      setToast({
        type: 'ok',
        text: `Attached production file "${res.artwork.originalFileName}" (${res.artwork.fileCategory}) to order.`,
      });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Upload failed.' });
    }
  };

  const downloadPrivateFile = async (id: number, fileName: string) => {
    try {
      const blob = await api.downloadArtworkBlob(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Download failed.' });
    }
  };

  const navItems: { id: AdminSection; path: string; label: string; icon: any }[] = [
    { id: 'overview', path: '/admin', label: 'Dashboard Overview', icon: BarChart3 },
    { id: 'products', path: '/admin/products', label: `Products (${products.length})`, icon: LayoutGrid },
    { id: 'orders', path: '/admin/orders', label: `Orders (${orders.length})`, icon: Package },
    { id: 'artwork', path: '/admin/artwork', label: `Artwork & Proofs (${designs.length})`, icon: FileCheck2 },
    { id: 'banners', path: '/admin/banners', label: `Home Banners (${banners.length})`, icon: ImageIcon },
    { id: 'clients', path: '/admin/clients', label: `Happy Customers (${clients.length})`, icon: Users },
    { id: 'inquiries', path: '/admin/inquiries', label: `Customers & Inquiries`, icon: MessageSquare },
    { id: 'settings', path: '/admin/settings', label: 'UPI, Coupons & Content', icon: Settings },
  ];

  const filteredProducts =
    productBrandFilter === 'All'
      ? products
      : products.filter((p) => p.brand === productBrandFilter);

  const persistProductOrder = async (nextOrderedList: Product[], successMessage: string) => {
    const previous = products;
    const withUpdatedSort = nextOrderedList.map((item, idx) => ({ ...item, sortOrder: idx + 1 }));
    setProducts(withUpdatedSort);
    setReorderingProducts(true);
    try {
      const res = await api.adminReorderProducts(withUpdatedSort.map((p) => p.id));
      setProducts(res.products);
      await onStorefrontDataChanged();
      setToast({ type: 'ok', text: successMessage });
    } catch (err) {
      setProducts(previous);
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save new product sequence.',
      });
    } finally {
      setReorderingProducts(false);
    }
  };

  const moveProductInGlobalList = async (productId: number, targetGlobalIndex: number) => {
    const currentIdx = products.findIndex((p) => p.id === productId);
    if (currentIdx < 0) return;
    const clampedTarget = Math.max(0, Math.min(products.length - 1, targetGlobalIndex));
    if (clampedTarget === currentIdx) return;
    const next = [...products];
    const [moved] = next.splice(currentIdx, 1);
    next.splice(clampedTarget, 0, moved);
    await persistProductOrder(
      next,
      `Moved "${moved.name}" to position #${clampedTarget + 1}. Storefront updated.`,
    );
  };

  const moveFilteredProductByStep = async (filteredIdx: number, direction: -1 | 1) => {
    const targetFilteredIdx = filteredIdx + direction;
    if (targetFilteredIdx < 0 || targetFilteredIdx >= filteredProducts.length) return;
    const movingProd = filteredProducts[filteredIdx];
    const swapTargetProd = filteredProducts[targetFilteredIdx];
    const fromGlobal = products.findIndex((p) => p.id === movingProd.id);
    const toGlobal = products.findIndex((p) => p.id === swapTargetProd.id);
    if (fromGlobal < 0 || toGlobal < 0) return;
    const next = [...products];
    const [moved] = next.splice(fromGlobal, 1);
    next.splice(toGlobal, 0, moved);
    await persistProductOrder(
      next,
      `Updated sequence: "${moved.name}" is now at #${toGlobal + 1}.`,
    );
  };

  const handleProductDrop = async (targetProductId: number) => {
    if (dragProductId === null || dragProductId === targetProductId) {
      setDragProductId(null);
      setDragOverProductId(null);
      return;
    }
    const fromIdx = products.findIndex((p) => p.id === dragProductId);
    const toIdx = products.findIndex((p) => p.id === targetProductId);
    setDragProductId(null);
    setDragOverProductId(null);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...products];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    await persistProductOrder(
      next,
      `Moved "${moved.name}" to position #${toIdx + 1}. Storefront updated.`,
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Sidebar with separate dedicated admin page URLs */}
        <aside className="lg:col-span-3">
          <div className="sticky top-24 rounded-2xl border border-[#D1D5DB] bg-white p-4 shadow-xs">
            <div className="border-b border-[#E5E7EB] pb-3 mb-3">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#9B1C1C]">
                Operations Console
              </p>
              <h1 className="font-serif-display text-xl font-bold text-[#111827]">
                Kompass &amp; Zodiac Admin
              </h1>
              <p className="truncate text-xs text-[#6B7280]">{user.email}</p>
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.path)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                      section === item.id
                        ? 'bg-[#2E2B7A] text-white'
                        : 'text-[#4B5563] hover:bg-[#F7F8FA] hover:text-[#111827]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="space-y-6 lg:col-span-9">
          {toast && (
            <div
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-semibold ${
                toast.type === 'ok'
                  ? 'border-[#257A1E]/30 bg-[#DCFCE7] text-[#14532D]'
                  : 'border-[#9B1C1C]/30 bg-[#FEE2E2] text-[#7F1D1D]'
              }`}
            >
              <span>{toast.text}</span>
              <button type="button" onClick={() => setToast(null)} className="underline">
                Dismiss
              </button>
            </div>
          )}

          {/* ==================== OVERVIEW ==================== */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                {[
                  { label: 'Total Sales Value', val: formatINR(analytics.totalSales ?? 0), tone: 'text-[#2E2B7A]' },
                  { label: 'Total Orders', val: String(analytics.totalOrders ?? 0), tone: 'text-[#111827]' },
                  { label: 'Pending / Artwork', val: String(analytics.pendingOrders ?? 0), tone: 'text-[#C26100]' },
                  { label: 'In Production / Dispatch', val: String(analytics.productionOrders ?? 0), tone: 'text-[#257A1E]' },
                  { label: 'Registered Customers', val: String(analytics.totalCustomers ?? 0), tone: 'text-[#2E2B7A]' },
                  { label: 'Approved Mockups', val: String(analytics.approvedMockups ?? 0), tone: 'text-[#257A1E]' },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl border border-[#D1D5DB] bg-white p-5 shadow-xs"
                  >
                    <p className="text-xs font-semibold text-[#6B7280]">{kpi.label}</p>
                    <p className={`mt-1 font-mono text-2xl font-bold tabular-nums ${kpi.tone}`}>
                      {kpi.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-serif-display text-xl font-bold text-[#111827]">
                    Recent Orders Queue
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('/admin/orders')}
                    className="text-xs font-bold text-[#2E2B7A] hover:underline"
                  >
                    Manage All Orders →
                  </button>
                </div>
                {orders.length === 0 ? (
                  <p className="text-sm text-[#6B7280]">No orders submitted yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E5E7EB] text-[#6B7280]">
                        <tr>
                          <th className="py-2 pr-3">Order #</th>
                          <th className="py-2 pr-3">Company</th>
                          <th className="py-2 pr-3">Division</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3F6]">
                        {orders.slice(0, 8).map((o) => (
                          <tr key={o.id}>
                            <td className="py-2.5 pr-3 font-mono font-bold text-[#2E2B7A]">
                              {o.orderNumber}
                            </td>
                            <td className="py-2.5 pr-3 font-semibold text-[#111827]">
                              {o.companyName}
                            </td>
                            <td className="py-2.5 pr-3">{o.brandDivision}</td>
                            <td className="py-2.5 pr-3">
                              <span className="rounded bg-[#ECEBFF] px-2 py-0.5 font-bold text-[#171165]">
                                {o.status}
                              </span>
                            </td>
                            <td className="py-2.5 text-right font-mono font-bold tabular-nums">
                              {formatINR(o.totalPayable)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== PRODUCTS CRUD ==================== */}
          {section === 'products' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D1D5DB] bg-white p-5 shadow-xs">
                <div>
                  <h2 className="font-serif-display text-xl font-bold text-[#111827]">
                    Product Catalog Management ({products.length} Lines)
                  </h2>
                  <p className="text-xs text-[#4B5563]">
                    Upload real product photographs and assign items to Kompass Print, Zodiac Forms, or Both Brands.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProductImageUrlInput('');
                    setEditingProduct({
                      name: '',
                      sku: '',
                      subtitle: '',
                      description: '',
                      brand: 'Kompass Print',
                      category: 'Printing',
                      subcategory: '',
                      material: '',
                      pricingModel: 'tiered',
                      moq: 25,
                      basePrice: 250,
                      status: 'active',
                      customizable: true,
                      images: [],
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E2B7A] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#171165]"
                >
                  <Plus className="h-4 w-4" />
                  Add New Product
                </button>
              </div>

              {editingProduct && (
                <form
                  onSubmit={handleSaveProduct}
                  className="space-y-5 rounded-2xl border-2 border-[#2E2B7A] bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                    <div>
                      <h3 className="font-serif-display text-lg font-bold text-[#2E2B7A]">
                        {editingProduct.id ? `Edit Product #${editingProduct.id}` : 'Create New Product'}
                      </h3>
                      <p className="text-xs text-[#6B7280]">
                        Select the Brand Division below and upload one or more product photos.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="rounded-lg border border-[#D1D5DB] px-3 py-1.5 text-xs font-bold text-[#4B5563] hover:text-[#111827]"
                    >
                      Cancel
                    </button>
                  </div>

                  {/* Unmistakable Visual Brand Division Picker */}
                  <div className="rounded-xl border border-[#D1D5DB] bg-[#F7F8FA] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                        Brand Division * (Choose where this product appears)
                      </label>
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                          editingProduct.brand === 'Zodiac Forms'
                            ? 'bg-[#FEE2E2] text-[#7F1D1D]'
                            : editingProduct.brand === 'Both'
                              ? 'bg-[#FFEDD5] text-[#7C2D12]'
                              : 'bg-[#ECEBFF] text-[#171165]'
                        }`}
                      >
                        Selected:{' '}
                        {editingProduct.brand === 'Both'
                          ? 'Kompass Print & Zodiac Forms (Both)'
                          : editingProduct.brand || 'Kompass Print'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {(
                        [
                          {
                            value: 'Kompass Print',
                            title: 'Kompass Print',
                            desc: 'Printing, Corporate Gifting & Signage',
                            activeClass: 'border-[#2E2B7A] bg-[#2E2B7A] text-white',
                          },
                          {
                            value: 'Zodiac Forms',
                            title: 'Zodiac Forms',
                            desc: 'Commercial Business Forms & Stationery',
                            activeClass: 'border-[#9B1C1C] bg-[#9B1C1C] text-white',
                          },
                          {
                            value: 'Both',
                            title: 'Both Brands',
                            desc: 'Listed in Kompass Print & Zodiac Forms',
                            activeClass: 'border-[#C26100] bg-[#C26100] text-white',
                          },
                        ] as const
                      ).map((opt) => {
                        const isSelected = (editingProduct.brand || 'Kompass Print') === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setEditingProduct((prev) =>
                                prev ? { ...prev, brand: opt.value } : prev,
                              )
                            }
                            className={`rounded-xl border-2 px-4 py-3 text-left transition ${
                              isSelected
                                ? opt.activeClass
                                : 'border-[#D1D5DB] bg-white text-[#111827] hover:border-[#2E2B7A]'
                            }`}
                          >
                            <p className="text-xs font-bold">{opt.title}</p>
                            <p
                              className={`mt-0.5 text-[11px] ${
                                isSelected ? 'text-white/85' : 'text-[#6B7280]'
                              }`}
                            >
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Product Photo Uploader + Optional URL */}
                  <div className="rounded-xl border border-[#D1D5DB] bg-[#F7F8FA] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#111827]">
                          Product Photos * ({(editingProduct.images || []).filter(Boolean).length} attached)
                        </label>
                        <p className="text-[11px] text-[#6B7280]">
                          Upload PNG, JPG, JPEG, or WEBP photos directly from your device (multiple supported).
                        </p>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2E2B7A] px-4 py-2 text-xs font-bold text-white hover:bg-[#171165]">
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingProductPhoto ? 'Uploading Photo…' : 'Upload Product Photo'}
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp"
                          multiple
                          disabled={uploadingProductPhoto}
                          onChange={(e) => {
                            handleProductPhotoUpload(e.target.files);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {(editingProduct.images || []).filter(Boolean).length > 0 ? (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {(editingProduct.images || []).filter(Boolean).map((imgUrl, idx) => (
                          <div
                            key={`${imgUrl}-${idx}`}
                            className={`relative overflow-hidden rounded-lg border-2 bg-white ${
                              idx === 0 ? 'border-[#2E2B7A]' : 'border-[#D1D5DB]'
                            }`}
                          >
                            <img
                              src={imgUrl}
                              alt={`Product photo ${idx + 1}`}
                              className="h-24 w-full object-cover"
                            />
                            {idx === 0 && (
                              <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded bg-[#2E2B7A] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                <Star className="h-2.5 w-2.5 fill-current" />
                                Primary
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProduct((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        images: (prev.images || []).filter((_, i) => i !== idx),
                                      }
                                    : prev,
                                )
                              }
                              aria-label="Remove photo"
                              className="absolute top-1.5 right-1.5 rounded-full bg-black/70 p-1 text-white hover:bg-[#9B1C1C]"
                            >
                              <X className="h-3 w-3" />
                            </button>
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingProduct((prev) => {
                                    if (!prev?.images) return prev;
                                    const next = [...prev.images];
                                    const [picked] = next.splice(idx, 1);
                                    next.unshift(picked);
                                    return { ...prev, images: next };
                                  })
                                }
                                className="w-full bg-[#F7F8FA] py-1 text-[10px] font-bold text-[#2E2B7A] hover:bg-[#ECEBFF]"
                              >
                                Set as Primary Cover
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-[#9CA3AF] bg-white p-5 text-center text-xs text-[#6B7280]">
                        No product photo added yet. Click <strong>Upload Product Photo</strong> above or paste an image link below.
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        placeholder="Optional: paste an existing image URL (https://... or /media/...)"
                        value={productImageUrlInput}
                        onChange={(e) => setProductImageUrlInput(e.target.value)}
                        className="flex-1 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = productImageUrlInput.trim();
                          if (!trimmed) return;
                          setEditingProduct((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  images: [...(prev.images || []).filter(Boolean), trimmed],
                                }
                              : prev,
                          );
                          setProductImageUrlInput('');
                        }}
                        className="rounded-lg border border-[#2E2B7A] bg-[#ECEBFF] px-3.5 py-2 text-xs font-bold text-[#171165]"
                      >
                        Add Link
                      </button>
                    </div>
                  </div>

                  {/* Labeled Product Metadata Fields */}
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 text-xs">
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Product Name *</label>
                      <input
                        required
                        placeholder="e.g. Executive Leather Diary"
                        value={editingProduct.name || ''}
                        onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Product SKU *</label>
                      <input
                        required
                        placeholder="e.g. KP-GIFT-099"
                        value={editingProduct.sku || ''}
                        onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Category *</label>
                      <select
                        value={editingProduct.category || 'Printing'}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, category: e.target.value as any })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-semibold"
                      >
                        <option value="Printing">Printing</option>
                        <option value="Corporate Gifting">Corporate Gifting</option>
                        <option value="Branding">Branding</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Subcategory *</label>
                      <input
                        required
                        placeholder="e.g. Visiting Cards, Diaries, Standees"
                        value={editingProduct.subcategory || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, subcategory: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Material Spec *</label>
                      <input
                        required
                        placeholder="e.g. 350 GSM Matte Art Card"
                        value={editingProduct.material || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, material: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Listing Status</label>
                      <select
                        value={editingProduct.status || 'active'}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, status: e.target.value as any })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-semibold"
                      >
                        <option value="active">Active</option>
                        <option value="draft">Draft</option>
                        <option value="out_of_stock">Out of Stock</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Base Price (INR) *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={editingProduct.basePrice ?? 250}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, basePrice: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Minimum Order Qty (MOQ) *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={editingProduct.moq ?? 25}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, moq: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Pricing Model</label>
                      <select
                        value={editingProduct.pricingModel || 'tiered'}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            pricingModel: e.target.value as any,
                          })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-semibold"
                      >
                        <option value="tiered">Quantity Tiered</option>
                        <option value="fixed">Fixed Price</option>
                        <option value="quotation">Quotation (RFQ)</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block font-bold text-[#374151]">Short Subtitle *</label>
                      <input
                        required
                        placeholder="Short one-line highlight for product cards"
                        value={editingProduct.subtitle || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, subtitle: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block font-bold text-[#374151]">Full Product Description *</label>
                      <textarea
                        required
                        rows={2}
                        placeholder="Detailed commercial print specifications, paper/finish options, and turnaround"
                        value={editingProduct.description || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, description: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={uploadingProductPhoto}
                      className="rounded-xl bg-[#2E2B7A] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#171165] disabled:opacity-60"
                    >
                      {editingProduct.id ? 'Update Product in Database' : 'Save New Product to Database'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="rounded-xl border border-[#D1D5DB] bg-white px-4 py-2.5 text-xs font-bold text-[#4B5563]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Brand Filter Bar + Rearrange Hint */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'All', label: `All Brands (${products.length})` },
                      {
                        id: 'Kompass Print',
                        label: `Kompass Print (${products.filter((p) => p.brand === 'Kompass Print').length})`,
                      },
                      {
                        id: 'Zodiac Forms',
                        label: `Zodiac Forms (${products.filter((p) => p.brand === 'Zodiac Forms').length})`,
                      },
                      {
                        id: 'Both',
                        label: `Kompass & Zodiac (${products.filter((p) => p.brand === 'Both').length})`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setProductBrandFilter(f.id)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                        productBrandFilter === f.id
                          ? 'bg-[#2E2B7A] text-white'
                          : 'border border-[#D1D5DB] bg-white text-[#4B5563] hover:border-[#2E2B7A]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E2B7A]/20 bg-[#ECEBFF]/70 px-3 py-1.5 text-[11px] font-semibold text-[#171165]">
                  <GripVertical className="h-3.5 w-3.5" />
                  {reorderingProducts
                    ? 'Saving product sequence…'
                    : 'Drag rows, click Up/Down, or pick a # position to rearrange products'}
                </span>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#D1D5DB] bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F7F8FA] text-[#4B5563]">
                      <tr>
                        <th className="px-3 py-3">Order</th>
                        <th className="px-3 py-3">Photo</th>
                        <th className="px-3 py-3">SKU</th>
                        <th className="px-3 py-3">Product</th>
                        <th className="px-3 py-3">Brand</th>
                        <th className="px-3 py-3">Category</th>
                        <th className="px-3 py-3">Price / MOQ</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredProducts.map((p, filteredIdx) => {
                        const globalIdx = products.findIndex((item) => item.id === p.id);
                        const isDragging = dragProductId === p.id;
                        const isDropTarget =
                          dragOverProductId === p.id && dragProductId !== null && dragProductId !== p.id;
                        return (
                          <tr
                            key={p.id}
                            draggable={!reorderingProducts}
                            onDragStart={() => setDragProductId(p.id)}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (dragOverProductId !== p.id) setDragOverProductId(p.id);
                            }}
                            onDragLeave={() => {
                              if (dragOverProductId === p.id) setDragOverProductId(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              handleProductDrop(p.id);
                            }}
                            onDragEnd={() => {
                              setDragProductId(null);
                              setDragOverProductId(null);
                            }}
                            className={`transition ${
                              isDragging
                                ? 'bg-[#ECEBFF]/60 opacity-60'
                                : isDropTarget
                                  ? 'border-t-2 border-t-[#2E2B7A] bg-[#ECEBFF]/40'
                                  : 'hover:bg-[#F7F8FA]'
                            }`}
                          >
                            <td className="px-3 py-2 whitespace-nowrap">
                              <div className="flex items-center gap-1">
                                <span
                                  title="Drag to rearrange"
                                  className="cursor-grab p-0.5 text-[#9CA3AF] hover:text-[#2E2B7A] active:cursor-grabbing"
                                >
                                  <GripVertical className="h-4 w-4" />
                                </span>
                                <select
                                  aria-label={`Sequence position for ${p.name}`}
                                  disabled={reorderingProducts}
                                  value={globalIdx + 1}
                                  onChange={(e) =>
                                    moveProductInGlobalList(p.id, Number(e.target.value) - 1)
                                  }
                                  className="w-14 rounded border border-[#D1D5DB] bg-white px-1.5 py-1 font-mono text-[11px] font-bold text-[#111827]"
                                >
                                  {products.map((_, posIdx) => (
                                    <option key={posIdx + 1} value={posIdx + 1}>
                                      #{posIdx + 1}
                                    </option>
                                  ))}
                                </select>
                                <div className="flex flex-col">
                                  <button
                                    type="button"
                                    disabled={reorderingProducts || filteredIdx === 0}
                                    onClick={() => moveFilteredProductByStep(filteredIdx, -1)}
                                    title="Move up"
                                    aria-label={`Move ${p.name} up`}
                                    className="rounded p-0.5 text-[#4B5563] hover:bg-[#ECEBFF] hover:text-[#2E2B7A] disabled:opacity-30"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      reorderingProducts ||
                                      filteredIdx === filteredProducts.length - 1
                                    }
                                    onClick={() => moveFilteredProductByStep(filteredIdx, 1)}
                                    title="Move down"
                                    aria-label={`Move ${p.name} down`}
                                    className="rounded p-0.5 text-[#4B5563] hover:bg-[#ECEBFF] hover:text-[#2E2B7A] disabled:opacity-30"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2">
                              {p.images?.[0] ? (
                                <img
                                  src={p.images[0]}
                                  alt={p.name}
                                  className="h-10 w-12 rounded-md border border-[#E5E7EB] object-cover"
                                />
                              ) : (
                                <div className="flex h-10 w-12 items-center justify-center rounded-md bg-[#F1F3F6] text-[10px] text-[#9CA3AF]">
                                  No img
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 font-mono font-bold text-[#2E2B7A]">{p.sku}</td>
                            <td className="px-3 py-2.5 font-semibold text-[#111827]">{p.name}</td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
                                  p.brand === 'Zodiac Forms'
                                    ? 'bg-[#FEE2E2] text-[#7F1D1D]'
                                    : p.brand === 'Both'
                                      ? 'bg-[#FFEDD5] text-[#7C2D12]'
                                      : 'bg-[#ECEBFF] text-[#171165]'
                                }`}
                              >
                                {p.brand === 'Both' ? 'Kompass & Zodiac' : p.brand}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-[#4B5563]">{p.category}</td>
                            <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap">
                              {formatINR(p.basePrice)} · MOQ {p.moq}
                            </td>
                            <td className="px-3 py-2.5 capitalize">{p.status}</td>
                            <td className="px-3 py-2.5 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setProductImageUrlInput('');
                                  setEditingProduct({ ...p, images: [...(p.images || [])] });
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="font-bold text-[#2E2B7A] hover:underline"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.adminDeleteProduct(p.id);
                                  await loadAll();
                                  await onStorefrontDataChanged();
                                }}
                                className="font-bold text-[#9B1C1C] hover:underline"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== ORDERS MANAGEMENT ==================== */}
          {section === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-serif-display text-2xl font-bold text-[#111827]">
                Order Fulfillment &amp; Production Master Files
              </h2>
              {orders.length === 0 ? (
                <div className="rounded-2xl border border-[#D1D5DB] bg-white p-8 text-sm text-[#6B7280]">
                  No orders in queue yet.
                </div>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-[#D1D5DB] bg-white p-5 shadow-xs space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
                      <div>
                        <span className="font-mono text-base font-bold text-[#2E2B7A]">
                          {order.orderNumber}
                        </span>
                        <span className="ml-2 font-bold text-[#111827]">{order.companyName}</span>
                        <p className="text-xs text-[#4B5563]">
                          {order.contactName} · {order.contactPhone} · {order.contactEmail}{' '}
                          {order.gstin ? `· GSTIN: ${order.gstin}` : ''}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="rounded bg-[#ECEBFF] px-2 py-0.5 font-bold text-[#171165]">
                            {order.paymentMethod || 'UPI QR Payment'}
                          </span>
                          {order.razorpayOrderId && (
                            <span className="rounded bg-[#DCFCE7] px-2 py-0.5 font-mono font-bold text-[#14532D]">
                              UPI UTR: {order.razorpayOrderId}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-base font-bold tabular-nums">
                          {formatINR(order.totalPayable)}
                        </span>
                        <button
                          type="button"
                          onClick={() => exportGstInvoicePdf(order, settings || undefined)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] px-3 py-1.5 text-xs font-bold"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Invoice PDF
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-4 text-xs">
                      <div>
                        <label className="mb-1 block font-bold text-[#4B5563]">Workflow Stage</label>
                        <select
                          value={order.status}
                          onChange={(e) => handleOrderUpdate(order.id, { status: e.target.value })}
                          className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-2 font-bold text-[#111827]"
                        >
                          {stages.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-bold text-[#4B5563]">Payment Status</label>
                        <select
                          value={order.paymentStatus}
                          onChange={(e) =>
                            handleOrderUpdate(order.id, { paymentStatus: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-2 font-bold"
                        >
                          <option value="Payment Pending">Payment Pending</option>
                          <option value="UPI Verification Pending">UPI Verification Pending</option>
                          <option value="Confirmed / Paid">Confirmed / Paid</option>
                          <option value="Quotation Pending">Quotation Pending</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-bold text-[#4B5563]">Courier AWB / Tracking</label>
                        <input
                          defaultValue={order.trackingNumber}
                          onBlur={(e) =>
                            e.target.value !== order.trackingNumber &&
                            handleOrderUpdate(order.id, { trackingNumber: e.target.value })
                          }
                          placeholder="Enter AWB number"
                          className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-2 font-mono"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-bold text-[#4B5563]">
                          Attach Final Production / .CDR
                        </label>
                        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#2E2B7A] bg-[#ECEBFF]/50 px-3 py-2 font-bold text-[#171165]">
                          <Upload className="h-3.5 w-3.5" />
                          Upload PDF / SVG / .CDR
                          <input
                            type="file"
                            accept=".pdf,.svg,.cdr,.eps,.ai,.png,.jpg"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleProductionUpload(order.id, file);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5563]">
                      <input
                        defaultValue={order.internalNotes}
                        onBlur={(e) =>
                          e.target.value !== order.internalNotes &&
                          handleOrderUpdate(order.id, { internalNotes: e.target.value })
                        }
                        placeholder="Add internal pre-press / press floor notes…"
                        className="flex-1 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-xs"
                      />
                      {order.cdrFileId && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadPrivateFile(order.cdrFileId!, `${order.orderNumber}-master.cdr`)
                          }
                          className="rounded-lg bg-[#DCFCE7] px-3 py-1.5 font-bold text-[#14532D]"
                        >
                          Download .CDR Master
                        </button>
                      )}
                      {order.productionArtworkId && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadPrivateFile(
                              order.productionArtworkId!,
                              `${order.orderNumber}-production.pdf`,
                            )
                          }
                          className="rounded-lg bg-[#ECEBFF] px-3 py-1.5 font-bold text-[#171165]"
                        >
                          Download Production File
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ==================== ARTWORK & MOCKUP QUEUE ==================== */}
          {section === 'artwork' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs space-y-4">
                <h2 className="font-serif-display text-xl font-bold text-[#111827]">
                  Customer Customization Proofs ({designs.length})
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {designs.map(({ design, user: owner }) => (
                    <div
                      key={design.id}
                      className="flex gap-4 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4"
                    >
                      {design.mockupDataUrl && (
                        <img
                          src={design.mockupDataUrl}
                          alt={design.productName}
                          className="h-24 w-28 shrink-0 rounded-lg border border-[#D1D5DB] bg-white object-contain"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1 text-xs">
                        <p className="font-bold text-[#111827]">
                          Proof #{design.id} · {design.productName}
                        </p>
                        <p className="text-[#4B5563]">
                          {owner.companyName || owner.name || owner.email} · Qty {design.quantity}
                        </p>
                        <p className="text-[#4B5563]">
                          {design.selectedColor} · {design.printingMethod}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await api.adminUpdateDesign(design.id, 'approved');
                              await loadAll();
                            }}
                            className="rounded bg-[#257A1E] px-2.5 py-1 font-bold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.adminUpdateDesign(design.id, 'changes_requested');
                              await loadAll();
                            }}
                            className="rounded bg-[#F08C1A] px-2.5 py-1 font-bold text-white"
                          >
                            Request Revision
                          </button>
                          {design.originalArtworkId && (
                            <button
                              type="button"
                              onClick={() =>
                                downloadPrivateFile(
                                  design.originalArtworkId!,
                                  `proof-${design.id}-original`,
                                )
                              }
                              className="rounded border border-[#2E2B7A] bg-white px-2.5 py-1 font-bold text-[#2E2B7A]"
                            >
                              Original File
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs space-y-3">
                <h3 className="font-serif-display text-lg font-bold text-[#111827]">
                  All Archived Artwork &amp; Production Files ({artworkFiles.length})
                </h3>
                <div className="space-y-2 text-xs">
                  {artworkFiles.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2"
                    >
                      <div>
                        <span className="font-bold text-[#111827]">{f.originalFileName}</span>
                        <span className="ml-2 rounded bg-[#ECEBFF] px-2 py-0.5 text-[10px] font-bold text-[#171165]">
                          {f.fileCategory}
                        </span>
                      </div>
                      {f.storageLocation === 'local_secure' && (
                        <button
                          type="button"
                          onClick={() => downloadPrivateFile(f.id, f.originalFileName)}
                          className="font-bold text-[#2E2B7A] hover:underline"
                        >
                          Download
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== BANNERS MANAGER ==================== */}
          {section === 'banners' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newBanner.imageUrl.trim()) {
                    setToast({
                      type: 'err',
                      text: 'Please upload a banner photo or provide an image URL.',
                    });
                    return;
                  }
                  try {
                    await api.adminSaveBanner(newBanner, editingBannerId ?? undefined);
                    setEditingBannerId(null);
                    setNewBanner({
                      title: '',
                      subtitle: '',
                      badgeText: 'New Offer',
                      badgeTone: 'primary',
                      imageUrl: '',
                      linkUrl: '/products',
                      sortOrder: banners.length + 1,
                      enabled: true,
                    });
                    await loadAll();
                    await onStorefrontDataChanged();
                    setToast({
                      type: 'ok',
                      text: editingBannerId ? 'Banner slide updated.' : 'New banner slide added.',
                    });
                  } catch (err) {
                    setToast({
                      type: 'err',
                      text: err instanceof Error ? err.message : 'Unable to save banner.',
                    });
                  }
                }}
                className="space-y-4 rounded-2xl border border-[#D1D5DB] bg-white p-5 shadow-xs text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-serif-display text-lg font-bold text-[#111827]">
                      {editingBannerId
                        ? `Edit Banner Slide #${editingBannerId}`
                        : 'Add Homepage / First Page Carousel Banner'}
                    </h2>
                    <p className="text-[11px] text-[#6B7280]">
                      Increase, decrease, reorder, or change banners anytime. You can also manage them directly on the Home &amp; About Us page.
                    </p>
                  </div>
                  {editingBannerId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBannerId(null);
                        setNewBanner({
                          title: '',
                          subtitle: '',
                          badgeText: 'New Offer',
                          badgeTone: 'primary',
                          imageUrl: '',
                          linkUrl: '/products',
                          sortOrder: banners.length + 1,
                          enabled: true,
                        });
                      }}
                      className="rounded-lg border border-[#D1D5DB] px-3 py-1.5 font-bold text-[#4B5563]"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                {/* Banner Photo Upload + Preview */}
                <div className="rounded-xl border border-[#D1D5DB] bg-[#F7F8FA] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="font-bold text-[#111827]">Banner Photo *</label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2E2B7A] px-3.5 py-2 font-bold text-white hover:bg-[#171165]">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingBannerPhoto ? 'Uploading…' : 'Upload Banner Photo'}
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp"
                        disabled={uploadingBannerPhoto}
                        onChange={(e) => {
                          handleBannerPhotoUpload(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {newBanner.imageUrl && (
                    <img
                      src={newBanner.imageUrl}
                      alt="Banner preview"
                      className="h-36 w-full rounded-lg border border-[#D1D5DB] object-cover"
                    />
                  )}
                  <input
                    required
                    placeholder="Or paste Banner Image URL (https://... or /media/...)"
                    value={newBanner.imageUrl}
                    onChange={(e) => setNewBanner({ ...newBanner, imageUrl: e.target.value })}
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">Banner Headline *</label>
                    <input
                      required
                      placeholder="e.g. Corporate Gifting & Festival Hampers"
                      value={newBanner.title}
                      onChange={(e) => setNewBanner({ ...newBanner, title: e.target.value })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">Subtitle</label>
                    <input
                      placeholder="Short supporting message"
                      value={newBanner.subtitle}
                      onChange={(e) => setNewBanner({ ...newBanner, subtitle: e.target.value })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#374151]">Badge Text</label>
                    <input
                      placeholder="New Offer"
                      value={newBanner.badgeText}
                      onChange={(e) => setNewBanner({ ...newBanner, badgeText: e.target.value })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Badge Color</label>
                      <select
                        value={newBanner.badgeTone}
                        onChange={(e) =>
                          setNewBanner({ ...newBanner, badgeTone: e.target.value as any })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-semibold"
                      >
                        <option value="primary">Kompass Purple</option>
                        <option value="secondary">Kompass Green</option>
                        <option value="tertiary">Kompass Orange</option>
                        <option value="zodiac">Zodiac Crimson</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#374151]">Slide Order</label>
                      <input
                        type="number"
                        min={1}
                        value={newBanner.sortOrder}
                        onChange={(e) =>
                          setNewBanner({ ...newBanner, sortOrder: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-bold text-[#374151]">Destination Link URL</label>
                    <input
                      placeholder="/products, /studio, /zodiac-forms"
                      value={newBanner.linkUrl}
                      onChange={(e) => setNewBanner({ ...newBanner, linkUrl: e.target.value })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={uploadingBannerPhoto}
                  className="rounded-xl bg-[#2E2B7A] px-5 py-2.5 font-bold text-white hover:bg-[#171165]"
                >
                  {editingBannerId ? 'Update Banner Slide' : '+ Add Banner Slide (Increase)'}
                </button>
              </form>

              <div className="space-y-3">
                {banners.map((b, idx) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D1D5DB] bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={b.imageUrl}
                        alt={b.title}
                        className="h-16 w-28 rounded-lg border border-[#E5E7EB] object-cover"
                      />
                      <div>
                        <p className="text-sm font-bold text-[#111827]">{b.title}</p>
                        <p className="text-xs text-[#4B5563] line-clamp-1">{b.subtitle}</p>
                        <p className="text-[11px] text-[#6B7280]">
                          Slide #{b.sortOrder} · {b.badgeText} · Links to {b.linkUrl}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={async () => {
                          await api.adminSaveBanner(
                            { sortOrder: Math.max(1, b.sortOrder - 1) },
                            b.id,
                          );
                          await loadAll();
                          await onStorefrontDataChanged();
                        }}
                        title="Move Up"
                        className="rounded-lg border border-[#D1D5DB] p-1.5 text-[#4B5563] hover:text-[#111827] disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === banners.length - 1}
                        onClick={async () => {
                          await api.adminSaveBanner({ sortOrder: b.sortOrder + 1 }, b.id);
                          await loadAll();
                          await onStorefrontDataChanged();
                        }}
                        title="Move Down"
                        className="rounded-lg border border-[#D1D5DB] p-1.5 text-[#4B5563] hover:text-[#111827] disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBannerId(b.id);
                          setNewBanner({
                            title: b.title,
                            subtitle: b.subtitle,
                            badgeText: b.badgeText,
                            badgeTone: b.badgeTone,
                            imageUrl: b.imageUrl,
                            linkUrl: b.linkUrl,
                            sortOrder: b.sortOrder,
                            enabled: b.enabled,
                          });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#2E2B7A] bg-[#ECEBFF] px-3 py-1.5 font-bold text-[#171165]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminSaveBanner({ enabled: !b.enabled }, b.id);
                          await loadAll();
                          await onStorefrontDataChanged();
                        }}
                        className={`rounded-lg px-3 py-1.5 font-bold ${
                          b.enabled
                            ? 'bg-[#DCFCE7] text-[#14532D]'
                            : 'bg-[#F1F3F6] text-[#6B7280]'
                        }`}
                      >
                        {b.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminDeleteBanner(b.id);
                          await loadAll();
                          await onStorefrontDataChanged();
                          setToast({ type: 'ok', text: 'Banner removed (count decreased).' });
                        }}
                        title="Delete Banner (Decrease)"
                        className="rounded-lg p-1.5 text-[#9B1C1C] hover:bg-[#FEE2E2]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== CLIENTS & TESTIMONIALS ==================== */}
          {section === 'clients' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    if (editingClientId) {
                      await api.adminUpdateClient(editingClientId, { ...newClient, featured: true });
                      setToast({ type: 'ok', text: 'Happy customer updated.' });
                    } else {
                      await api.adminAddClient({ ...newClient, featured: true });
                      setToast({ type: 'ok', text: 'Happy customer logo added.' });
                    }
                    setEditingClientId(null);
                    setNewClient({
                      name: '',
                      industry: 'IT & Corporate',
                      logoUrl: '',
                      testimonial: '',
                      contactPerson: '',
                      contactRole: '',
                    });
                    await loadAll();
                    await onStorefrontDataChanged();
                  } catch (err) {
                    setToast({
                      type: 'err',
                      text: err instanceof Error ? err.message : 'Unable to save happy customer.',
                    });
                  }
                }}
                className="grid grid-cols-1 gap-3.5 rounded-2xl border border-[#D1D5DB] bg-white p-5 shadow-xs sm:grid-cols-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
                  <div>
                    <h2 className="font-serif-display text-lg font-bold text-[#111827]">
                      {editingClientId ? 'Edit Happy Customer Logo & Category' : 'Add Happy Customer Logo & Category'}
                    </h2>
                    <p className="text-[11px] text-[#4B5563]">
                      Upload client logos with their industry category to showcase on About Us, Home, and Our Clients pages.
                    </p>
                  </div>
                  {editingClientId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingClientId(null);
                        setNewClient({
                          name: '',
                          industry: 'IT & Corporate',
                          logoUrl: '',
                          testimonial: '',
                          contactPerson: '',
                          contactRole: '',
                        });
                      }}
                      className="rounded-lg border border-[#D1D5DB] px-3 py-1.5 font-bold text-[#4B5563] hover:bg-[#F7F8FA]"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[#4B5563]">Happy Customer / Company Name *</label>
                  <input
                    required
                    placeholder="e.g. Apex Pharma Labs Pvt Ltd"
                    value={newClient.name}
                    onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
                    className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[#4B5563]">Customer Category *</label>
                  <div className="flex gap-2">
                    <select
                      value={
                        HAPPY_CUSTOMER_CATEGORIES.includes(newClient.industry)
                          ? newClient.industry
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          setNewClient({ ...newClient, industry: e.target.value });
                        } else if (HAPPY_CUSTOMER_CATEGORIES.includes(newClient.industry)) {
                          setNewClient({ ...newClient, industry: '' });
                        }
                      }}
                      className="w-1/2 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-2 font-semibold text-[#111827]"
                    >
                      {HAPPY_CUSTOMER_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value="__custom__">Other / Custom…</option>
                    </select>
                    <input
                      required
                      placeholder="Category label *"
                      value={newClient.industry}
                      onChange={(e) => setNewClient({ ...newClient, industry: e.target.value })}
                      className="w-1/2 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                    />
                  </div>
                </div>

                {/* Customer Logo Upload + Preview */}
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 sm:col-span-2">
                  <label className="mb-2 block font-bold text-[#111827]">
                    Happy Customer Logo (PNG / JPG / WEBP)
                  </label>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-16 w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#D1D5DB] bg-white p-2">
                      {newClient.logoUrl ? (
                        <img
                          src={newClient.logoUrl}
                          alt="Customer logo preview"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-[11px] font-semibold text-[#9CA3AF]">No logo yet</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-2 min-w-[220px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2E2B7A] px-3.5 py-2 font-bold text-white hover:bg-[#171165]">
                          <Upload className="h-3.5 w-3.5" />
                          {uploadingClientLogo ? 'Uploading Logo…' : 'Upload Customer Logo'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            disabled={uploadingClientLogo}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              setUploadingClientLogo(true);
                              try {
                                const uploaded = await api.adminUploadMedia(file);
                                setNewClient((prev) => ({ ...prev, logoUrl: uploaded.url }));
                                setToast({ type: 'ok', text: `Logo "${file.name}" uploaded.` });
                              } catch (err) {
                                setToast({
                                  type: 'err',
                                  text: err instanceof Error ? err.message : 'Logo upload failed.',
                                });
                              } finally {
                                setUploadingClientLogo(false);
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                        {newClient.logoUrl && (
                          <button
                            type="button"
                            onClick={() => setNewClient({ ...newClient, logoUrl: '' })}
                            className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-2 font-bold text-[#9B1C1C]"
                          >
                            Remove Logo
                          </button>
                        )}
                      </div>
                      <input
                        placeholder="Or paste logo image URL (optional)"
                        value={newClient.logoUrl}
                        onChange={(e) => setNewClient({ ...newClient, logoUrl: e.target.value })}
                        className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-[11px]"
                      />
                    </div>
                  </div>
                </div>

                <input
                  placeholder="Contact Person (Optional)"
                  value={newClient.contactPerson}
                  onChange={(e) => setNewClient({ ...newClient, contactPerson: e.target.value })}
                  className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                />
                <input
                  placeholder="Role / Title (Optional)"
                  value={newClient.contactRole}
                  onChange={(e) => setNewClient({ ...newClient, contactRole: e.target.value })}
                  className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                />
                <textarea
                  rows={2}
                  placeholder="Customer Testimonial / Feedback (Optional)"
                  value={newClient.testimonial}
                  onChange={(e) => setNewClient({ ...newClient, testimonial: e.target.value })}
                  className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 sm:col-span-2"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E2B7A] px-5 py-2.5 font-bold text-white hover:bg-[#171165] sm:w-fit"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {editingClientId ? 'Update Happy Customer' : 'Save Happy Customer'}
                </button>
              </form>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {clients.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#D1D5DB] bg-white p-4 text-xs"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-1.5">
                        {c.logoUrl ? (
                          <img
                            src={c.logoUrl}
                            alt={c.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <span className="font-serif-display text-base font-bold text-[#2E2B7A]">
                            {c.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="inline-block rounded bg-[#ECEBFF] px-2 py-0.5 text-[10px] font-bold text-[#171165]">
                          {c.industry}
                        </span>
                        <p className="mt-1 font-bold text-[#111827]">{c.name}</p>
                        {c.testimonial && (
                          <p className="mt-1 line-clamp-2 text-[#4B5563]">“{c.testimonial}”</p>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingClientId(c.id);
                          setNewClient({
                            name: c.name,
                            industry: c.industry,
                            logoUrl: c.logoUrl || '',
                            testimonial: c.testimonial || '',
                            contactPerson: c.contactPerson || '',
                            contactRole: c.contactRole || '',
                          });
                        }}
                        className="rounded-lg border border-[#D1D5DB] px-2.5 py-1 font-bold text-[#2E2B7A] hover:bg-[#ECEBFF]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${c.name}`}
                        onClick={async () => {
                          await api.adminDeleteClient(c.id);
                          await loadAll();
                          await onStorefrontDataChanged();
                          setToast({ type: 'ok', text: `Removed "${c.name}".` });
                        }}
                        className="rounded-lg p-1.5 text-[#9B1C1C] hover:bg-[#FEE2E2]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== CUSTOMERS & INQUIRIES ==================== */}
          {section === 'inquiries' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs">
                <h2 className="font-serif-display text-xl font-bold text-[#111827]">
                  Inquiries, RFQs &amp; Sample Requests ({inquiries.length})
                </h2>
                <div className="mt-4 space-y-2.5 text-xs">
                  {inquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4"
                    >
                      <div>
                        <span className="rounded bg-[#ECEBFF] px-2 py-0.5 font-bold uppercase text-[#171165]">
                          {inq.type}
                        </span>
                        <span className="ml-2 font-bold text-[#111827]">
                          {inq.companyName || inq.name || inq.email}
                        </span>
                        <p className="mt-1 text-[#4B5563]">
                          {inq.email} {inq.phone ? `· ${inq.phone}` : ''}
                        </p>
                        {inq.productInterest && (
                          <p className="font-semibold text-[#2E2B7A]">{inq.productInterest}</p>
                        )}
                        {inq.message && <p className="mt-1 text-[#4B5563]">{inq.message}</p>}
                      </div>
                      <select
                        value={inq.status}
                        onChange={async (e) => {
                          await api.adminUpdateInquiry(inq.id, e.target.value);
                          await loadAll();
                        }}
                        className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-bold capitalize"
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="quoted">Quoted</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs">
                <h2 className="font-serif-display text-xl font-bold text-[#111827]">
                  Registered B2B Accounts ({customers.length})
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E5E7EB] text-[#6B7280]">
                      <tr>
                        <th className="py-2 pr-3">Name / Company</th>
                        <th className="py-2 pr-3">Email</th>
                        <th className="py-2 pr-3">GSTIN</th>
                        <th className="py-2">Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F3F6]">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2 pr-3 font-semibold text-[#111827]">
                            {c.companyName || c.name || '—'}
                          </td>
                          <td className="py-2 pr-3">{c.email}</td>
                          <td className="py-2 pr-3 font-mono">{c.gstin || '—'}</td>
                          <td className="py-2 uppercase font-bold text-[#2E2B7A]">{c.role}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== UPI ACCOUNTS, COUPONS & EDITABLE SITE SETTINGS ==================== */}
          {section === 'settings' && settings && (
            <div className="space-y-6">
              {/* Direct UPI QR Payment Accounts */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await api.adminSaveSettings('payments', {
                      upiOnly: true,
                      kompassUpiId: settings.payments?.kompassUpiId || '8560001177@ptaxis',
                      kompassPayeeName: settings.payments?.kompassPayeeName || 'Kompass Print',
                      zodiacUpiId: settings.payments?.zodiacUpiId || '7597333555@axl',
                      zodiacPayeeName: settings.payments?.zodiacPayeeName || 'Zodiac Forms',
                      upiNote: settings.payments?.upiNote || '',
                    });
                    await onStorefrontDataChanged();
                    setToast({ type: 'ok', text: 'Brand UPI QR payment accounts updated.' });
                  } catch (err) {
                    setToast({
                      type: 'err',
                      text: err instanceof Error ? err.message : 'Unable to save UPI accounts.',
                    });
                  }
                }}
                className="space-y-4 rounded-2xl border border-[#2E2B7A]/30 bg-white p-6 shadow-xs text-xs"
              >
                <div>
                  <h2 className="font-serif-display text-xl font-bold text-[#111827]">
                    Direct UPI QR Payment Accounts (No Gateway Fee)
                  </h2>
                  <p className="mt-1 text-[#4B5563]">
                    Checkout dynamically generates NPCI-standard UPI QR codes using the brand-matched UPI ID below.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-[#2E2B7A]">Kompass Print UPI ID *</label>
                    <input
                      required
                      placeholder="8560001177@ptaxis"
                      value={settings.payments?.kompassUpiId || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          payments: {
                            upiOnly: true,
                            kompassPayeeName: settings.payments?.kompassPayeeName || 'Kompass Print',
                            zodiacUpiId: settings.payments?.zodiacUpiId || '7597333555@axl',
                            zodiacPayeeName: settings.payments?.zodiacPayeeName || 'Zodiac Forms',
                            upiNote: settings.payments?.upiNote || '',
                            kompassUpiId: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono font-bold text-[#111827]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#2E2B7A]">Kompass Payee Name *</label>
                    <input
                      required
                      placeholder="Kompass Print"
                      value={settings.payments?.kompassPayeeName || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          payments: {
                            upiOnly: true,
                            kompassUpiId: settings.payments?.kompassUpiId || '8560001177@ptaxis',
                            zodiacUpiId: settings.payments?.zodiacUpiId || '7597333555@axl',
                            zodiacPayeeName: settings.payments?.zodiacPayeeName || 'Zodiac Forms',
                            upiNote: settings.payments?.upiNote || '',
                            kompassPayeeName: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#9B1C1C]">Zodiac Forms UPI ID *</label>
                    <input
                      required
                      placeholder="7597333555@axl"
                      value={settings.payments?.zodiacUpiId || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          payments: {
                            upiOnly: true,
                            kompassUpiId: settings.payments?.kompassUpiId || '8560001177@ptaxis',
                            kompassPayeeName: settings.payments?.kompassPayeeName || 'Kompass Print',
                            zodiacPayeeName: settings.payments?.zodiacPayeeName || 'Zodiac Forms',
                            upiNote: settings.payments?.upiNote || '',
                            zodiacUpiId: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono font-bold text-[#111827]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#9B1C1C]">Zodiac Payee Name *</label>
                    <input
                      required
                      placeholder="Zodiac Forms"
                      value={settings.payments?.zodiacPayeeName || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          payments: {
                            upiOnly: true,
                            kompassUpiId: settings.payments?.kompassUpiId || '8560001177@ptaxis',
                            kompassPayeeName: settings.payments?.kompassPayeeName || 'Kompass Print',
                            zodiacUpiId: settings.payments?.zodiacUpiId || '7597333555@axl',
                            upiNote: settings.payments?.upiNote || '',
                            zodiacPayeeName: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-bold text-[#4B5563]">Checkout UPI Payment Instructions</label>
                    <input
                      placeholder="Scan with Google Pay, PhonePe, Paytm, or BHIM and submit UTR reference."
                      value={settings.payments?.upiNote || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          payments: {
                            upiOnly: true,
                            kompassUpiId: settings.payments?.kompassUpiId || '8560001177@ptaxis',
                            kompassPayeeName: settings.payments?.kompassPayeeName || 'Kompass Print',
                            zodiacUpiId: settings.payments?.zodiacUpiId || '7597333555@axl',
                            zodiacPayeeName: settings.payments?.zodiacPayeeName || 'Zodiac Forms',
                            upiNote: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#257A1E] px-5 py-2.5 font-bold text-white hover:bg-[#14532D]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Save Direct UPI Accounts
                </button>
              </form>

              {/* Editable Contact Details */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.adminSaveSettings('contact', settings.contact);
                  await onStorefrontDataChanged();
                  setToast({ type: 'ok', text: 'Live contact & business details updated.' });
                }}
                className="space-y-4 rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs text-xs"
              >
                <h2 className="font-serif-display text-xl font-bold text-[#111827]">
                  Editable Business Contact &amp; GST Details
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    placeholder="Phone Number"
                    value={settings.contact.phone}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        contact: { ...settings.contact, phone: e.target.value },
                      })
                    }
                    className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                  />
                  <input
                    placeholder="WhatsApp Digits (919820012345)"
                    value={settings.contact.whatsappNumber}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        contact: { ...settings.contact, whatsappNumber: e.target.value },
                      })
                    }
                    className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono"
                  />
                  <input
                    placeholder="Primary Sales Email"
                    value={settings.contact.email}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        contact: { ...settings.contact, email: e.target.value },
                      })
                    }
                    className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                  />
                  <input
                    placeholder="Company GSTIN"
                    value={settings.contact.gstin}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        contact: { ...settings.contact, gstin: e.target.value },
                      })
                    }
                    className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono"
                  />
                  <input
                    placeholder="Business Hours"
                    value={settings.contact.businessHours}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        contact: { ...settings.contact, businessHours: e.target.value },
                      })
                    }
                    className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 sm:col-span-2"
                  />
                  <textarea
                    rows={2}
                    placeholder="Office & Production Facility Address"
                    value={settings.contact.address}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        contact: { ...settings.contact, address: e.target.value },
                      })
                    }
                    className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 sm:col-span-2"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E2B7A] px-5 py-2.5 font-bold text-white"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Save Website Contact Details
                </button>
              </form>

              {/* Coupon Manager */}
              <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs space-y-4 text-xs">
                <h2 className="flex items-center gap-2 font-serif-display text-xl font-bold text-[#111827]">
                  <Tag className="h-5 w-5 text-[#C26100]" />
                  Promotional Coupons ({coupons.length})
                </h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await api.adminAddCoupon({ ...newCoupon, active: true });
                    setNewCoupon({
                      code: '',
                      description: '',
                      discountType: 'percent',
                      discountValue: 10,
                      minOrderAmount: 5000,
                    });
                    await loadAll();
                    setToast({ type: 'ok', text: 'Promo coupon created.' });
                  }}
                  className="grid grid-cols-1 gap-2.5 sm:grid-cols-5"
                >
                  <input
                    required
                    placeholder="CODE"
                    value={newCoupon.code}
                    onChange={(e) =>
                      setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })
                    }
                    className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono uppercase"
                  />
                  <input
                    required
                    placeholder="Description"
                    value={newCoupon.description}
                    onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
                    className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 sm:col-span-2"
                  />
                  <input
                    type="number"
                    required
                    placeholder="Value (% or INR)"
                    value={newCoupon.discountValue}
                    onChange={(e) =>
                      setNewCoupon({ ...newCoupon, discountValue: Number(e.target.value) })
                    }
                    className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#2E2B7A] px-4 py-2 font-bold text-white"
                  >
                    Add Coupon
                  </button>
                </form>

                <div className="space-y-2">
                  {coupons.map((cp) => (
                    <div
                      key={cp.id}
                      className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2.5"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#2E2B7A]">{cp.code}</span>
                        <span className="ml-2 text-[#4B5563]">{cp.description}</span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminDeleteCoupon(cp.id);
                          await loadAll();
                        }}
                        className="text-[#9B1C1C]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
