import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  Gift,
  Layers,
  Megaphone,
  MessageCircle,
  Printer,
  Send,
  Sparkles,
  Star,
} from 'lucide-react';
import { api } from '../lib/api';
import { BannerCarousel } from '../components/BannerCarousel';
import { ProductCard } from '../components/ProductCard';
import type { BootstrapPayload, UserProfile } from '../types';

interface HomePageProps {
  bootstrap: BootstrapPayload;
  navigate: (to: string) => void;
  user: UserProfile | null;
  onBannersChanged: () => Promise<void>;
}

const PRINTING_ITEMS = [
  { name: 'Visiting Cards', zodiac: false },
  { name: 'Letterheads', zodiac: false },
  { name: 'Envelopes', zodiac: false },
  { name: 'Pre-Printed Invoices', zodiac: true },
  { name: 'Bill Books', zodiac: true },
  { name: 'Voucher Pads', zodiac: true },
  { name: 'Challan Books', zodiac: true },
  { name: 'Pamphlets', zodiac: false },
  { name: 'Catalogues', zodiac: false },
  { name: 'Notebooks', zodiac: false },
  { name: 'Books', zodiac: false },
  { name: 'Dot Matrix Continuous Printing Stationery', zodiac: true },
];

const GIFTING_ITEMS = [
  'Pens',
  'Diaries',
  'Keychains',
  'Coffee Mugs',
  'Insulated Bottles',
  'Mobile Stands',
  'Pen Stands',
  'Wooden Articles',
  'Gift Combos',
  'Jute Bags',
  'Canvas Bags',
  'Paper Bags',
  'Felt Bags',
  'Laptop Bags',
  'Trophies',
  'Shields',
  'Calendars',
  'Customized T-Shirts',
];

const BRANDING_ITEMS = [
  { name: 'Flex Printing', desc: 'Star Flex & weatherproof outdoor hoardings' },
  { name: 'Vinyl Printing', desc: '3M adhesive wall & frosted glass graphics' },
  { name: '3D Letter Boards', desc: 'Illuminated acrylic & brushed SS channel letters' },
  { name: 'Lollipop Signboards', desc: 'Double-sided backlit street flange boards' },
  { name: 'Roll-Up Standees', desc: '6×3 ft aluminum cassette exhibition displays' },
  { name: 'Indoor Branding', desc: 'Reception murals, wayfinding & wall plaques' },
  { name: 'Outdoor Branding', desc: 'ACP facades, dealer boards & promo canopies' },
  { name: 'Office Branding', desc: 'Turnkey launch & branch workspace packages' },
];

export const HomePage: React.FC<HomePageProps> = ({
  bootstrap,
  navigate,
  user,
  onBannersChanged,
}) => {
  const { banners, bestsellers, featured, trending, clients, settings, brandAssets } = {
    banners: bootstrap.banners,
    bestsellers: bootstrap.bestsellerProducts,
    featured: bootstrap.featuredProducts,
    trending: bootstrap.trendingProducts,
    clients: bootstrap.clients,
    settings: bootstrap.settings,
    brandAssets: bootstrap.brandAssets,
  };

  const [showcaseTab, setShowcaseTab] = useState<'bestsellers' | 'featured' | 'trending'>('bestsellers');

  // Quick RFQ & Newsletter states
  const [rfq, setRfq] = useState({
    name: '',
    companyName: '',
    email: '',
    phone: '',
    productInterest: '',
    quantity: '',
    message: '',
  });
  const [rfqStatus, setRfqStatus] = useState<string | null>(null);
  const [rfqBusy, setRfqBusy] = useState(false);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState<string | null>(null);

  const showcaseList =
    showcaseTab === 'bestsellers'
      ? bestsellers
      : showcaseTab === 'featured'
        ? featured
        : trending;

  const handleRfqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRfqBusy(true);
    setRfqStatus(null);
    try {
      const res = await api.submitInquiry({ ...rfq, type: 'quotation' });
      setRfqStatus(res.message);
      setRfq({
        name: '',
        companyName: '',
        email: '',
        phone: '',
        productInterest: '',
        quantity: '',
        message: '',
      });
    } catch (err) {
      setRfqStatus(err instanceof Error ? err.message : 'Unable to send quotation request.');
    } finally {
      setRfqBusy(false);
    }
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      const res = await api.submitInquiry({ type: 'newsletter', email: newsletterEmail.trim() });
      setNewsletterMsg(res.message);
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterMsg(err instanceof Error ? err.message : 'Subscription failed.');
    }
  };

  const whatsappUrl = `https://wa.me/${settings?.contact?.whatsappNumber || '919820012345'}?text=${encodeURIComponent(
    'Hello Kompass Print & Zodiac Forms! I would like a bulk quote for corporate printing / gifting.',
  )}`;

  return (
    <div className="space-y-16 pb-16">
      {/* ==================== FULL-WIDTH AUTO-SCROLLING BANNER EDITION ==================== */}
      <div className="bg-white">
        <BannerCarousel
          banners={banners}
          navigate={navigate}
          user={user}
          onBannersChanged={onBannersChanged}
        />

        {/* Horizontal Hero Copy & Dual-Brand CTA Bar */}
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-7">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2E2B7A]">
                {settings?.hero?.eyebrow || 'www.kompassprint.com · India’s B2B Print & Gifting Partner'}
              </p>
              <h1 className="font-serif-display text-3xl font-bold tracking-tight text-[#111827] sm:text-4xl">
                {settings?.hero?.headline ||
                  'Everything Your Business Needs to Make an Impression.'}
              </h1>
              <p className="max-w-2xl text-base text-[#4B5563]">
                {settings?.hero?.subheadline ||
                  'Premium Printing, Creative Branding & Customized Corporate Gifting – All Under One Roof.'}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2E2B7A] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#171165]"
              >
                Explore Products (38)
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/studio')}
                className="inline-flex items-center justify-center gap-2 rounded-lg border-2 border-[#2E2B7A] bg-[#ECEBFF] px-6 py-3.5 text-sm font-bold text-[#171165] transition hover:bg-[#2E2B7A] hover:text-white"
              >
                <Sparkles className="h-4 w-4" />
                Customize Your Product
              </button>
            </div>
          </div>

          {/* Trust & Dual-Brand Strip */}
          <div className="mt-7 grid grid-cols-2 gap-3 border-t border-[#E5E7EB] pt-6 sm:grid-cols-4">
            {[
              { icon: Building2, label: '1,400+ Indian Enterprises', sub: 'GST Tax Invoicing' },
              { icon: Sparkles, label: 'Live Mockup Studio', sub: 'Approve proofs pre-print' },
              { icon: Layers, label: 'Zodiac Forms Division', sub: 'Rotary web & NCR presses' },
              { icon: Award, label: '48-Hr Express Dispatch', sub: '18,000+ Pan-India PINs' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-center gap-3 rounded-lg bg-[#F7F8FA] p-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#2E2B7A] shadow-2xs">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#111827]">{item.label}</p>
                    <p className="text-[11px] text-[#6B7280]">{item.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ==================== THREE SERVICE PILLARS ==================== */}
      <section className="mx-auto max-w-[1440px] space-y-10 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#C26100]">
              Three Core B2B Divisions
            </p>
            <h2 className="mt-1 font-serif-display text-3xl font-bold text-[#111827]">
              38 Specialized Product Lines Across Print, Gifting &amp; Signage
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/categories')}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2E2B7A] hover:underline"
          >
            Browse Full Category Directory
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Pillar A: Printing (12 Lines) */}
        <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ECEBFF] text-[#2E2B7A]">
                <Printer className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif-display text-xl font-bold text-[#111827]">
                  A. Commercial &amp; Office Printing
                </h3>
                <p className="text-xs font-medium text-[#4B5563]">
                  12 product lines · Kompass Offset Stationery + Zodiac Forms Commercial Forms
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/products?category=Printing')}
              className="rounded-lg bg-[#ECEBFF] px-4 py-2 text-xs font-bold text-[#171165] hover:bg-[#2E2B7A] hover:text-white"
            >
              View All 12 Printing Lines →
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {PRINTING_ITEMS.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() =>
                  navigate(`/products?category=Printing&subcategory=${encodeURIComponent(item.name)}`)
                }
                className={`group flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                  item.zodiac
                    ? 'border-[#FEE2E2] bg-[#FEF2F2]/60 hover:border-[#9B1C1C]'
                    : 'border-[#E5E7EB] bg-[#F7F8FA] hover:border-[#2E2B7A] hover:bg-white'
                }`}
              >
                <span className="text-xs font-bold text-[#111827] group-hover:text-[#2E2B7A] sm:text-sm">
                  {item.name}
                </span>
                {item.zodiac ? (
                  <span className="ml-2 shrink-0 rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[10px] font-bold text-[#9B1C1C]">
                    Zodiac
                  </span>
                ) : (
                  <ArrowRight className="ml-2 h-3.5 w-3.5 shrink-0 text-[#6B7280] transition group-hover:translate-x-0.5 group-hover:text-[#2E2B7A]" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Pillar B: Corporate Gifting (18 Lines) */}
        <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#257A1E]">
                <Gift className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif-display text-xl font-bold text-[#111827]">
                  B. Customized Corporate Gifting &amp; Apparel
                </h3>
                <p className="text-xs font-medium text-[#4B5563]">
                  18 customizable lines · Fiber laser engraving, UV rotary print, sublimation &amp; embroidery
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/products?category=Corporate%20Gifting')}
              className="rounded-lg bg-[#DCFCE7] px-4 py-2 text-xs font-bold text-[#14532D] hover:bg-[#257A1E] hover:text-white"
            >
              View All 18 Gifting Lines →
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
            {GIFTING_ITEMS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() =>
                  navigate(
                    `/products?category=Corporate%20Gifting&subcategory=${encodeURIComponent(name)}`,
                  )
                }
                className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-3 text-left text-xs font-bold text-[#111827] transition hover:border-[#257A1E] hover:bg-[#DCFCE7]/40 hover:text-[#14532D]"
              >
                <span className="truncate">{name}</span>
                <ArrowRight className="ml-1 h-3 w-3 shrink-0 opacity-60" />
              </button>
            ))}
          </div>
        </div>

        {/* Pillar C: Branding & Signage (8 Lines) */}
        <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#C26100]">
                <Megaphone className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif-display text-xl font-bold text-[#111827]">
                  C. Indoor, Outdoor &amp; Architectural Branding
                </h3>
                <p className="text-xs font-medium text-[#4B5563]">
                  8 turnkey signage lines · Fabrication &amp; site installation across major Indian metros
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/products?category=Branding')}
              className="rounded-lg bg-[#FFEDD5] px-4 py-2 text-xs font-bold text-[#7C2D12] hover:bg-[#C26100] hover:text-white"
            >
              View All 8 Branding Lines →
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {BRANDING_ITEMS.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() =>
                  navigate(`/products?category=Branding&subcategory=${encodeURIComponent(item.name)}`)
                }
                className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-left transition hover:border-[#F08C1A] hover:bg-white hover:shadow-xs"
              >
                <p className="text-sm font-bold text-[#111827]">{item.name}</p>
                <p className="mt-1 text-xs text-[#4B5563]">{item.desc}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== ZODIAC FORMS SISTER BRAND SPOTLIGHT ==================== */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-2xl border border-[#9B1C1C]/25 bg-gradient-to-br from-[#7F1D1D] via-[#9B1C1C] to-[#581111] text-white shadow-lg">
          <div className="grid grid-cols-1 items-center gap-8 p-8 lg:grid-cols-12 lg:p-10">
            <div className="space-y-4 lg:col-span-7">
              <div className="inline-flex items-center gap-3 rounded-xl bg-white px-4 py-2.5 shadow-sm">
                {brandAssets.zodiacLogo && (
                  <img
                    src={brandAssets.zodiacLogo}
                    alt="Zodiac Forms Commercial Printing"
                    className="h-9 w-auto object-contain"
                  />
                )}
                <span className="border-l border-[#E5E7EB] pl-3 text-xs font-bold uppercase tracking-wider text-[#9B1C1C]">
                  Sister Brand Division
                </span>
              </div>
              <h2 className="font-serif-display text-3xl font-bold leading-tight">
                Industrial Business Forms, GST Invoices &amp; Continuous Stationery
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-[#FEE2E2]">
                Engineered for Tally, SAP, logistics hubs, weighbridges, and high-volume banking
                operations. Multi-part NCR carbonless bill books, delivery challans, and tractor-fed
                dot-matrix computer forms printed on rotary web presses.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/products?brand=Zodiac%20Forms')}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-bold text-[#9B1C1C] transition hover:bg-[#FEE2E2]"
                >
                  Explore Zodiac Forms Catalog
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/studio?product=pre-printed-a4-gst-invoices')}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/40 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20"
                >
                  Customize GST Invoice Layout
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:col-span-5">
              {[
                {
                  title: 'Pre-Printed A4 GST Invoices',
                  meta: 'Laser-ready · 80 GSM / NCR',
                  slug: 'pre-printed-a4-gst-invoices',
                },
                {
                  title: 'Dot Matrix Continuous Forms',
                  meta: '2-Ply & 3-Ply · 1,000 sheets/box',
                  slug: 'continuous-computer-stationery',
                },
                {
                  title: 'Multi-Part NCR Bill Books',
                  meta: 'Sequential red numbering',
                  slug: 'ncr-bill-books',
                },
                {
                  title: 'Delivery Challan Books',
                  meta: 'Triplicate warehouse sets',
                  slug: 'delivery-challan-books',
                },
              ].map((card) => (
                <button
                  key={card.slug}
                  type="button"
                  onClick={() => navigate(`/products/${card.slug}`)}
                  className="rounded-xl border border-white/20 bg-white/10 p-4 text-left backdrop-blur-xs transition hover:bg-white/20"
                >
                  <p className="text-sm font-bold text-white">{card.title}</p>
                  <p className="mt-1 text-xs text-[#FEE2E2]">{card.meta}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== POPULAR / FEATURED / TRENDING PRODUCTS ==================== */}
      <section className="mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#2E2B7A]">
              Enterprise Procurement Favorites
            </p>
            <h2 className="mt-1 font-serif-display text-3xl font-bold text-[#111827]">
              Popular B2B Print &amp; Corporate Gifting Products
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-[#D1D5DB] bg-white p-1">
            {[
              { id: 'bestsellers', label: 'Bestsellers' },
              { id: 'featured', label: 'Featured' },
              { id: 'trending', label: 'Trending Now' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setShowcaseTab(tab.id as any)}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  showcaseTab === tab.id
                    ? 'bg-[#2E2B7A] text-white'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {showcaseList.slice(0, 8).map((prod) => (
            <ProductCard key={prod.id} product={prod} navigate={navigate} />
          ))}
        </div>
      </section>

      {/* ==================== CLIENTS & TESTIMONIALS ==================== */}
      <section className="border-y border-[#D1D5DB] bg-white py-14">
        <div className="mx-auto max-w-[1440px] space-y-8 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#257A1E]">
                Verified Corporate Partnerships
              </p>
              <h2 className="mt-1 font-serif-display text-3xl font-bold text-[#111827]">
                Trusted by Procurement Teams Across India
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/clients')}
              className="text-sm font-bold text-[#2E2B7A] hover:underline"
            >
              View All Clients &amp; Case Studies →
            </button>
          </div>

          {/* Happy Customers Logo Strip */}
          {clients.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {clients.slice(0, 12).map((client) => (
                <button
                  key={`logo-${client.id}`}
                  type="button"
                  onClick={() => navigate('/clients')}
                  className="flex flex-col items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 text-center transition hover:border-[#2E2B7A] hover:bg-white"
                >
                  <div className="flex h-12 w-full items-center justify-center rounded-lg bg-white p-1.5">
                    {client.logoUrl ? (
                      <img
                        src={client.logoUrl}
                        alt={client.name}
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="font-serif-display text-base font-bold text-[#2E2B7A]">
                        {client.name
                          .split(' ')
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join('')
                          .toUpperCase()}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 line-clamp-1 text-xs font-bold text-[#111827]">{client.name}</p>
                  <span className="mt-0.5 rounded bg-[#ECEBFF] px-2 py-0.5 text-[10px] font-semibold text-[#171165]">
                    {client.industry}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {clients
              .filter((c) => c.testimonial && c.testimonial.trim().length > 0)
              .slice(0, 3)
              .map((client) => (
                <div
                  key={client.id}
                  className="flex flex-col justify-between rounded-xl border border-[#D1D5DB] bg-[#F7F8FA] p-6"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 text-[#F08C1A]">
                        {[0, 1, 2, 3, 4].map((n) => (
                          <Star key={n} className="h-4 w-4 fill-current" />
                        ))}
                      </div>
                      {client.logoUrl && (
                        <img
                          src={client.logoUrl}
                          alt={client.name}
                          className="h-7 w-auto max-w-[72px] object-contain"
                        />
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-[#111827]">“{client.testimonial}”</p>
                  </div>
                  <div className="mt-5 border-t border-[#D1D5DB] pt-3">
                    <p className="text-sm font-bold text-[#2E2B7A]">{client.name}</p>
                    <p className="text-xs text-[#4B5563]">
                      {client.contactPerson ? `${client.contactPerson} · ` : ''}
                      {client.contactRole ? `${client.contactRole} ` : ''}({client.industry})
                    </p>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* ==================== BULK RFQ + WHATSAPP + NEWSLETTER ==================== */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Bulk Quotation Form */}
          <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs lg:col-span-7 lg:p-8">
            <h2 className="font-serif-display text-2xl font-bold text-[#111827]">
              Request a Bulk Corporate Quotation (RFQ)
            </h2>
            <p className="mt-1 text-sm text-[#4B5563]">
              Need custom dimensions, multi-city dispatch, or annual rate contracts? Get a formal GST
              proforma from our Mumbai print desk within 4 business hours.
            </p>
            <form onSubmit={handleRfqSubmit} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                required
                placeholder="Your Full Name *"
                value={rfq.name}
                onChange={(e) => setRfq({ ...rfq, name: e.target.value })}
                className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm focus:border-[#2E2B7A] focus:bg-white focus:outline-none"
              />
              <input
                required
                placeholder="Company / Organization *"
                value={rfq.companyName}
                onChange={(e) => setRfq({ ...rfq, companyName: e.target.value })}
                className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm focus:border-[#2E2B7A] focus:bg-white focus:outline-none"
              />
              <input
                required
                type="email"
                placeholder="Work Email *"
                value={rfq.email}
                onChange={(e) => setRfq({ ...rfq, email: e.target.value })}
                className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm focus:border-[#2E2B7A] focus:bg-white focus:outline-none"
              />
              <input
                required
                placeholder="Phone / WhatsApp Number *"
                value={rfq.phone}
                onChange={(e) => setRfq({ ...rfq, phone: e.target.value })}
                className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm focus:border-[#2E2B7A] focus:bg-white focus:outline-none"
              />
              <input
                placeholder="Product Interest (e.g. 500 Vacuum Bottles, 50 Box Continuous Forms)"
                value={rfq.productInterest}
                onChange={(e) => setRfq({ ...rfq, productInterest: e.target.value })}
                className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm sm:col-span-2 focus:border-[#2E2B7A] focus:bg-white focus:outline-none"
              />
              <textarea
                rows={3}
                placeholder="Printing specs, delivery city, target deadline…"
                value={rfq.message}
                onChange={(e) => setRfq({ ...rfq, message: e.target.value })}
                className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm sm:col-span-2 focus:border-[#2E2B7A] focus:bg-white focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                <button
                  type="submit"
                  disabled={rfqBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2E2B7A] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#171165] disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {rfqBusy ? 'Submitting RFQ…' : 'Submit Bulk Quotation Request'}
                </button>
                {rfqStatus && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#257A1E]">
                    <CheckCircle2 className="h-4 w-4" />
                    {rfqStatus}
                  </span>
                )}
              </div>
            </form>
          </div>

          {/* Right Column: Instant WhatsApp + Newsletter */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            <div className="rounded-2xl border border-[#257A1E]/30 bg-[#DCFCE7]/50 p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#257A1E] text-white">
                  <MessageCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-serif-display text-xl font-bold text-[#14532D]">
                    Instant WhatsApp Print Desk
                  </h3>
                  <p className="text-xs font-semibold text-[#257A1E]">
                    Direct line to Mumbai Production &amp; Zodiac Forms
                  </p>
                </div>
              </div>
              <p className="mt-3 text-sm text-[#14532D]">
                Share sample photos, urgency timelines, or GSTIN details directly on WhatsApp for
                same-day corporate sampling and dispatch slots.
              </p>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#257A1E] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#14532D]"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp ({settings?.contact?.phone || '+91 98200 12345'})
              </a>
            </div>

            <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6">
              <h3 className="font-serif-display text-xl font-bold text-[#111827]">
                B2B Catalog &amp; Festive Gifting Alerts
              </h3>
              <p className="mt-1 text-xs text-[#4B5563]">
                Receive seasonal Diwali corporate gift lookbooks, new Zodiac Forms paper stock updates,
                and corporate coupon codes.
              </p>
              <form onSubmit={handleNewsletter} className="mt-4 flex gap-2">
                <input
                  required
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="procurement@company.in"
                  className="flex-1 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm focus:border-[#2E2B7A] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#2E2B7A] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#171165]"
                >
                  Subscribe
                </button>
              </form>
              {newsletterMsg && (
                <p className="mt-2 text-xs font-semibold text-[#257A1E]">{newsletterMsg}</p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
