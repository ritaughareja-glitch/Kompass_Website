import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Package,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { api } from '../lib/api';
import { ProductCard } from '../components/ProductCard';
import { computeTierUnitPriceClient, formatINR, type Product, type UserProfile } from '../types';

interface ProductDetailPageProps {
  slug: string;
  navigate: (to: string) => void;
  user: UserProfile | null;
  onCartUpdated: () => Promise<void>;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  slug,
  navigate,
  user,
  onCartUpdated,
}) => {
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [printingMethod, setPrintingMethod] = useState('');
  const [quantity, setQuantity] = useState(25);

  const [cartBusy, setCartBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [sampleForm, setSampleForm] = useState({ name: '', email: '', phone: '', companyName: '' });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setActiveImageIdx(0);
    setFeedback(null);
    api
      .getProduct(slug)
      .then((res) => {
        if (cancelled) return;
        setProduct(res.product);
        setRelated(res.related);
        setSelectedColor(res.product.colors[0]?.name || 'Standard');
        setSelectedSize(res.product.sizes[0] || 'Standard');
        setPrintingMethod(res.product.printingMethods[0] || 'Standard Print');
        setQuantity(res.product.moq);
        document.title = `${res.product.name} | ${res.product.brand} — Kompass Print`;
      })
      .catch(() => {
        if (!cancelled) setProduct(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-[460px] animate-pulse rounded-2xl border border-[#D1D5DB] bg-white" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-serif-display text-2xl font-bold text-[#111827]">Product Not Found</h1>
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="mt-4 rounded-lg bg-[#2E2B7A] px-5 py-2.5 text-sm font-bold text-white"
        >
          Return to Catalog
        </button>
      </div>
    );
  }

  const unitPrice = computeTierUnitPriceClient(product, quantity);
  const estSubtotal = unitPrice * quantity;
  const estGst = Math.round(estSubtotal * 0.18);
  const isZodiac = product.brand === 'Zodiac Forms';

  const handleAddToCart = async () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    setCartBusy(true);
    setFeedback(null);
    try {
      await api.addToCart({
        productId: product.id,
        quantity: Math.max(product.moq, quantity),
        selectedColor,
        selectedSize,
        printingMethod,
      });
      await onCartUpdated();
      setFeedback({ type: 'ok', text: `Added ${quantity} × ${product.name} to your B2B cart.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to add item to cart.',
      });
    } finally {
      setCartBusy(false);
    }
  };

  const handleSampleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.submitInquiry({
        type: 'sample',
        ...sampleForm,
        productInterest: `${product.name} (${product.sku})`,
        quantity: String(quantity),
        message: `Sample / formal quote requested for ${selectedColor}, ${selectedSize}, ${printingMethod}.`,
      });
      setSampleOpen(false);
      setFeedback({
        type: 'ok',
        text: 'Sample & quotation request logged. Our B2B desk will contact you shortly.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Request failed.' });
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      {/* Product JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.name,
            sku: product.sku,
            description: product.description,
            brand: { '@type': 'Brand', name: product.brand },
            image: product.images,
            offers: {
              '@type': 'Offer',
              priceCurrency: 'INR',
              price: unitPrice,
              availability: 'https://schema.org/InStock',
            },
          }),
        }}
      />

      {/* Breadcrumbs */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[#2E2B7A]">
          Home
        </button>
        <ChevronRight className="h-3.5 w-3.5" />
        <button
          type="button"
          onClick={() => navigate(`/products?category=${encodeURIComponent(product.category)}`)}
          className="hover:text-[#2E2B7A]"
        >
          {product.category}
        </button>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-[#111827]">{product.name}</span>
      </nav>

      {/* Main 2-Column Product Workspace */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Image Gallery */}
        <div className="space-y-4 lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-[#D1D5DB] bg-white shadow-xs">
            <img
              src={product.images[activeImageIdx] || product.images[0]}
              alt={product.name}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImageIdx(i)}
                  className={`overflow-hidden rounded-xl border-2 bg-white transition ${
                    i === activeImageIdx
                      ? 'border-[#2E2B7A] shadow-xs'
                      : 'border-[#D1D5DB] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`${product.name} view ${i + 1}`} className="aspect-square w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Specs Card */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#D1D5DB] bg-white p-5 text-xs">
            <div>
              <p className="font-bold uppercase tracking-wider text-[#6B7280]">Material Spec</p>
              <p className="mt-1 font-semibold text-[#111827]">{product.material}</p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-wider text-[#6B7280]">Print Area</p>
              <p className="mt-1 font-mono font-semibold text-[#111827]">{product.printAreaMm}</p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-wider text-[#6B7280]">Production Time</p>
              <p className="mt-1 font-semibold text-[#257A1E]">{product.productionTime}</p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-wider text-[#6B7280]">Shipping &amp; Packing</p>
              <p className="mt-1 font-semibold text-[#111827]">{product.shippingInfo}</p>
            </div>
          </div>
        </div>

        {/* Right: Configuration & Volume Pricing */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                  isZodiac
                    ? 'bg-[#FEE2E2] text-[#7F1D1D]'
                    : product.brand === 'Both'
                      ? 'bg-[#FFEDD5] text-[#7C2D12]'
                      : 'bg-[#ECEBFF] text-[#171165]'
                }`}
              >
                {product.brand === 'Both'
                  ? 'Kompass Print & Zodiac Forms'
                  : `${product.brand} Division`}
              </span>
              <span className="font-mono text-xs font-semibold text-[#6B7280]">
                SKU: {product.sku}
              </span>
            </div>

            <h1 className="mt-3 font-serif-display text-3xl font-bold text-[#111827]">
              {product.name}
            </h1>
            <p className="mt-1 text-sm font-medium text-[#4B5563]">{product.subtitle}</p>
            <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">{product.description}</p>

            {/* Bulk Tier Pricing Table */}
            {product.pricingTiers.length > 0 && (
              <div className="mt-5 overflow-hidden rounded-xl border border-[#D1D5DB]">
                <div className="flex items-center justify-between bg-[#F7F8FA] px-4 py-2 text-xs font-bold text-[#111827]">
                  <span>B2B Volume Tier Pricing (Excl. 18% GST)</span>
                  <span className="text-[#257A1E]">MOQ: {product.moq}</span>
                </div>
                <div className="grid grid-cols-3 divide-x divide-[#E5E7EB] text-center">
                  {product.pricingTiers.map((tier) => {
                    const isActive =
                      quantity >= tier.minQty &&
                      (tier.maxQty === null || quantity <= tier.maxQty);
                    return (
                      <button
                        key={tier.minQty}
                        type="button"
                        onClick={() => setQuantity(tier.minQty)}
                        className={`p-3 transition ${
                          isActive ? 'bg-[#ECEBFF] text-[#171165]' : 'bg-white hover:bg-[#F7F8FA]'
                        }`}
                      >
                        <p className="text-[11px] font-bold text-[#4B5563]">
                          {tier.maxQty ? `${tier.minQty} – ${tier.maxQty}` : `${tier.minQty}+`}
                        </p>
                        <p className="mt-0.5 font-mono text-base font-bold text-[#2E2B7A] tabular-nums">
                          {formatINR(tier.unitPrice)}
                        </p>
                        <p className="text-[10px] font-bold text-[#257A1E]">{tier.savingsLabel}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Color Swatches */}
            {product.colors.length > 0 && (
              <div className="mt-5">
                <label className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Colour Variant: <span className="text-[#111827]">{selectedColor}</span>
                </label>
                <div className="mt-2 flex flex-wrap gap-2.5">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColor(c.name)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        selectedColor === c.name
                          ? 'border-[#2E2B7A] bg-[#ECEBFF] text-[#171165]'
                          : 'border-[#D1D5DB] bg-white text-[#111827] hover:border-[#2E2B7A]'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/20"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size & Printing Method */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Size / Spec
                </label>
                <select
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2.5 text-sm font-semibold text-[#111827]"
                >
                  {product.sizes.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Printing / Branding Method
                </label>
                <select
                  value={printingMethod}
                  onChange={(e) => setPrintingMethod(e.target.value)}
                  className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2.5 text-sm font-semibold text-[#111827]"
                >
                  {product.printingMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quantity Picker */}
            <div className="mt-5">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                Order Quantity (Min. {product.moq})
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {product.quantityOptions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuantity(q)}
                    className={`rounded-lg border px-3.5 py-2 font-mono text-xs font-bold tabular-nums transition ${
                      quantity === q
                        ? 'border-[#2E2B7A] bg-[#2E2B7A] text-white'
                        : 'border-[#D1D5DB] bg-[#F7F8FA] text-[#111827] hover:border-[#2E2B7A]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
                <input
                  type="number"
                  min={product.moq}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(product.moq, Number(e.target.value) || product.moq))}
                  className="w-28 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-xs font-bold text-[#111827] tabular-nums"
                />
              </div>
            </div>

            {/* Live Estimator Box */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F7F8FA] p-4 border border-[#E5E7EB]">
              <div>
                <p className="text-xs font-semibold text-[#4B5563]">
                  Estimated Total ({quantity} × {formatINR(unitPrice)})
                </p>
                <p className="font-mono text-2xl font-bold text-[#2E2B7A] tabular-nums">
                  {formatINR(estSubtotal)}
                  <span className="ml-2 text-xs font-normal text-[#6B7280]">
                    + {formatINR(estGst)} GST (18%)
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#257A1E]">
                <Truck className="h-4 w-4" />
                {estSubtotal >= 15000 ? 'Free Pan-India Freight' : '₹450 Standard Shipping'}
              </div>
            </div>

            {feedback && (
              <div
                className={`mt-4 flex items-center gap-2 rounded-lg p-3 text-xs font-semibold ${
                  feedback.type === 'ok'
                    ? 'bg-[#DCFCE7] text-[#14532D]'
                    : 'bg-[#FEE2E2] text-[#7F1D1D]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{feedback.text}</span>
                {feedback.type === 'ok' && (
                  <button
                    type="button"
                    onClick={() => navigate('/cart')}
                    className="ml-auto underline"
                  >
                    View Cart →
                  </button>
                )}
              </div>
            )}

            {/* Primary CTAs */}
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/studio?product=${encodeURIComponent(product.slug)}&color=${encodeURIComponent(selectedColor)}&qty=${quantity}`,
                  )
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F08C1A] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#C26100]"
              >
                <Sparkles className="h-4 w-4" />
                Customize in Live Studio
              </button>
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={cartBusy}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2E2B7A] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#171165] disabled:opacity-60"
              >
                <ShoppingBag className="h-4 w-4" />
                {cartBusy ? 'Adding…' : 'Add to B2B Cart'}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
              <button
                type="button"
                onClick={() => setSampleOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 font-bold text-[#2E2B7A] hover:underline"
              >
                <FileText className="h-3.5 w-3.5" />
                Request Sample or Custom Proforma Quote
              </button>
              <span className="inline-flex items-center gap-1 text-[#4B5563]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#257A1E]" />
                100% Print-Proof Approved Before Press
              </span>
            </div>

            {sampleOpen && (
              <form
                onSubmit={handleSampleSubmit}
                className="mt-4 space-y-3 rounded-xl border border-[#2E2B7A]/30 bg-[#ECEBFF]/40 p-4"
              >
                <p className="text-xs font-bold text-[#171165]">
                  Request Physical Sample / Formal Quotation for {product.name}
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Your Name"
                    value={sampleForm.name}
                    onChange={(e) => setSampleForm({ ...sampleForm, name: e.target.value })}
                    className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Company Name"
                    value={sampleForm.companyName}
                    onChange={(e) => setSampleForm({ ...sampleForm, companyName: e.target.value })}
                    className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Work Email"
                    value={sampleForm.email}
                    onChange={(e) => setSampleForm({ ...sampleForm, email: e.target.value })}
                    className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Phone / WhatsApp"
                    value={sampleForm.phone}
                    onChange={(e) => setSampleForm({ ...sampleForm, phone: e.target.value })}
                    className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-[#2E2B7A] px-4 py-2 text-xs font-bold text-white"
                >
                  Send Request
                </button>
              </form>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div className="rounded-xl border border-[#D1D5DB] bg-white p-3">
              <Clock className="mx-auto h-4 w-4 text-[#2E2B7A]" />
              <p className="mt-1 font-bold text-[#111827]">Fast Turnaround</p>
              <p className="text-[11px] text-[#6B7280]">{product.productionTime}</p>
            </div>
            <div className="rounded-xl border border-[#D1D5DB] bg-white p-3">
              <Package className="mx-auto h-4 w-4 text-[#257A1E]" />
              <p className="mt-1 font-bold text-[#111827]">Safe B2B Packing</p>
              <p className="text-[11px] text-[#6B7280]">Moisture &amp; transit sealed</p>
            </div>
            <div className="rounded-xl border border-[#D1D5DB] bg-white p-3">
              <ShieldCheck className="mx-auto h-4 w-4 text-[#C26100]" />
              <p className="mt-1 font-bold text-[#111827]">GST Compliant</p>
              <p className="text-[11px] text-[#6B7280]">Input tax credit invoice</p>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="space-y-4 border-t border-[#D1D5DB] pt-10">
          <h2 className="font-serif-display text-2xl font-bold text-[#111827]">
            Related {product.category} Lines
          </h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} navigate={navigate} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
