import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Star,
} from 'lucide-react';
import { api } from '../lib/api';
import { BannerCarousel } from '../components/BannerCarousel';
import type { BootstrapPayload, UserProfile } from '../types';

interface CorporatePageProps {
  bootstrap: BootstrapPayload;
  navigate: (to: string) => void;
  user?: UserProfile | null;
  onBannersChanged?: () => Promise<void>;
}

export const AboutPage: React.FC<CorporatePageProps> = ({
  bootstrap,
  navigate,
  user = null,
  onBannersChanged,
}) => {
  const { about, hero } = bootstrap.settings;
  const { brandAssets } = bootstrap;
  return (
    <div className="pb-14">
      <BannerCarousel
        banners={bootstrap.banners}
        navigate={navigate}
        user={user}
        onBannersChanged={onBannersChanged || (async () => {})}
      />

      <div className="mx-auto max-w-[1440px] space-y-10 px-4 pt-10 sm:px-6 lg:px-8">
        {/* Hero About Us Introduction */}
        <section className="rounded-2xl border border-[#D1D5DB] bg-white p-8 shadow-xs lg:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-8">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2E2B7A]">
                {hero.eyebrow || 'About Kompass Print & Zodiac Forms · www.kompassprint.com'}
              </p>
              <h1 className="font-serif-display text-3xl font-bold text-[#111827] sm:text-4xl">
                {about.headline}
              </h1>
              <p className="max-w-3xl text-base leading-relaxed text-[#4B5563]">{about.story}</p>
            </div>
            <div className="flex flex-col gap-3 lg:col-span-4">
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2E2B7A] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#171165]"
              >
                Explore All 38 Products
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/studio')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#2E2B7A] bg-[#ECEBFF] px-6 py-3 text-sm font-bold text-[#171165] transition hover:bg-[#2E2B7A] hover:text-white"
              >
                Launch Customization Studio
              </button>
              <button
                type="button"
                onClick={() => navigate('/home')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D1D5DB] bg-white px-6 py-2.5 text-xs font-bold text-[#111827] hover:border-[#2E2B7A]"
              >
                View Storefront Showcase &amp; Bestsellers →
              </button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {about.stats.map((st) => (
              <div
                key={st.label}
                className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 text-center"
              >
                <p className="font-mono text-2xl font-bold text-[#2E2B7A] sm:text-3xl">{st.value}</p>
                <p className="mt-1 text-xs font-semibold text-[#4B5563]">{st.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Dual Brand Divisions */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#2E2B7A]/25 bg-white p-8 shadow-xs space-y-4">
            {brandAssets.kompassLogo && (
              <img
                src={brandAssets.kompassLogo}
                alt="Kompass Print"
                className="h-12 w-auto object-contain"
              />
            )}
            <h2 className="font-serif-display text-2xl font-bold text-[#2E2B7A]">
              Kompass Print — Printing, Corporate Gifting &amp; Branding
            </h2>
            <p className="text-sm leading-relaxed text-[#4B5563]">{about.kompassMission}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('/printing')}
                className="rounded-lg bg-[#ECEBFF] px-3.5 py-2 text-xs font-bold text-[#171165] hover:bg-[#2E2B7A] hover:text-white"
              >
                Printing (12) →
              </button>
              <button
                type="button"
                onClick={() => navigate('/corporate-gifting')}
                className="rounded-lg bg-[#DCFCE7] px-3.5 py-2 text-xs font-bold text-[#14532D] hover:bg-[#257A1E] hover:text-white"
              >
                Corporate Gifting (18) →
              </button>
              <button
                type="button"
                onClick={() => navigate('/branding')}
                className="rounded-lg bg-[#FFEDD5] px-3.5 py-2 text-xs font-bold text-[#7C2D12] hover:bg-[#C26100] hover:text-white"
              >
                Branding (8) →
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#9B1C1C]/25 bg-white p-8 shadow-xs space-y-4">
            {brandAssets.zodiacLogo && (
              <img
                src={brandAssets.zodiacLogo}
                alt="Zodiac Forms"
                className="h-10 w-auto object-contain"
              />
            )}
            <h2 className="font-serif-display text-2xl font-bold text-[#9B1C1C]">
              Zodiac Forms — Commercial Printing &amp; Business Forms
            </h2>
            <p className="text-sm leading-relaxed text-[#4B5563]">{about.zodiacMission}</p>
            <button
              type="button"
              onClick={() => navigate('/zodiac-forms')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FEE2E2] px-4 py-2 text-xs font-bold text-[#7F1D1D] hover:bg-[#9B1C1C] hover:text-white"
            >
              Open Zodiac Forms Division <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Our Happy Customers Logo Showcase */}
        {bootstrap.clients.length > 0 && (
          <section className="rounded-2xl border border-[#D1D5DB] bg-white p-8 shadow-xs space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#257A1E]">
                  Our Happy Customers
                </p>
                <h2 className="mt-1 font-serif-display text-2xl font-bold text-[#111827]">
                  Brands &amp; Organizations We Proudly Serve
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/clients')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2E2B7A] hover:underline"
              >
                Explore All by Category ({bootstrap.clients.length}) <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {bootstrap.clients.slice(0, 12).map((client) => (
                <div
                  key={client.id}
                  onClick={() => navigate('/clients')}
                  className="flex cursor-pointer flex-col items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-center transition hover:border-[#2E2B7A] hover:bg-white hover:shadow-xs"
                >
                  <div className="flex h-14 w-full items-center justify-center rounded-lg bg-white p-2">
                    {client.logoUrl ? (
                      <img
                        src={client.logoUrl}
                        alt={client.name}
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="font-serif-display text-lg font-bold text-[#2E2B7A]">
                        {client.name
                          .split(' ')
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join('')
                          .toUpperCase()}
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 line-clamp-1 text-xs font-bold text-[#111827]">{client.name}</p>
                  <span className="mt-1 inline-block rounded bg-[#ECEBFF] px-2 py-0.5 text-[10px] font-semibold text-[#171165]">
                    {client.industry}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quick Navigation Cards to Every Separate Page */}
        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { title: 'Our Happy Customers', desc: 'Client logos by category & testimonials', to: '/clients' },
            { title: 'Production Gallery', desc: 'Finished printing, gifting & signage work', to: '/gallery' },
            { title: 'Track Order', desc: '10-stage live print & dispatch milestones', to: '/track-order' },
            { title: 'Contact & Bulk RFQ', desc: 'Facility map, WhatsApp & bulk quotes', to: '/contact' },
          ].map((card) => (
            <button
              key={card.to}
              type="button"
              onClick={() => navigate(card.to)}
              className="rounded-xl border border-[#D1D5DB] bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#2E2B7A]"
            >
              <p className="font-serif-display text-lg font-bold text-[#111827]">{card.title}</p>
              <p className="mt-1 text-xs text-[#4B5563]">{card.desc}</p>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
};

export const ClientsPage: React.FC<CorporatePageProps> = ({ bootstrap, navigate }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = Array.from(
    new Set(bootstrap.clients.map((c) => c.industry.trim()).filter(Boolean)),
  );

  const visibleClients =
    selectedCategory === 'All'
      ? bootstrap.clients
      : bootstrap.clients.filter((c) => c.industry.trim() === selectedCategory);

  const clientsWithTestimonials = visibleClients.filter((c) => c.testimonial && c.testimonial.trim().length > 0);

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[#D1D5DB] bg-white p-8 shadow-xs space-y-5">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#257A1E]">
            Verified B2B Partnerships
          </p>
          <h1 className="mt-1 font-serif-display text-3xl font-bold text-[#111827]">
            Our Happy Customers &amp; Enterprise Partners
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#4B5563]">
            Serving SaaS enterprises, banking networks, logistics fleets, healthcare leaders,
            educational institutes, and manufacturing plants across India with GST-compliant production.
          </p>
        </div>

        {/* Category Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] pt-4">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              selectedCategory === 'All'
                ? 'bg-[#2E2B7A] text-white'
                : 'border border-[#D1D5DB] bg-[#F7F8FA] text-[#111827] hover:border-[#2E2B7A]'
            }`}
          >
            All Categories ({bootstrap.clients.length})
          </button>
          {categories.map((cat) => {
            const count = bootstrap.clients.filter((c) => c.industry.trim() === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  selectedCategory === cat
                    ? 'bg-[#2E2B7A] text-white'
                    : 'border border-[#D1D5DB] bg-[#F7F8FA] text-[#111827] hover:border-[#2E2B7A]'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Happy Customers Logo Showcase Grid */}
      <section className="space-y-4">
        <h2 className="font-serif-display text-2xl font-bold text-[#111827]">
          Happy Customers Logo Wall
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {visibleClients.map((client) => (
            <div
              key={client.id}
              className="flex flex-col items-center justify-between rounded-2xl border border-[#D1D5DB] bg-white p-5 text-center shadow-xs transition hover:border-[#2E2B7A]"
            >
              <div className="flex h-20 w-full items-center justify-center rounded-xl border border-[#F1F3F6] bg-[#FAFAFB] p-3">
                {client.logoUrl ? (
                  <img
                    src={client.logoUrl}
                    alt={`${client.name} logo`}
                    loading="lazy"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="font-serif-display text-2xl font-bold text-[#2E2B7A]">
                    {client.name
                      .split(' ')
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                )}
              </div>
              <div className="mt-3 w-full">
                <p className="text-sm font-bold text-[#111827]">{client.name}</p>
                <span className="mt-1 inline-block rounded-md bg-[#ECEBFF] px-2.5 py-0.5 text-[11px] font-bold text-[#171165]">
                  {client.industry}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Client Testimonials (only rendered when testimonials exist) */}
      {clientsWithTestimonials.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif-display text-2xl font-bold text-[#111827]">
            Client Reviews &amp; Testimonials
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {clientsWithTestimonials.map((client) => (
              <div
                key={`quote-${client.id}`}
                className="flex flex-col justify-between rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="rounded-md bg-[#ECEBFF] px-2.5 py-1 text-[11px] font-bold text-[#171165]">
                      {client.industry}
                    </span>
                    <div className="flex text-[#F08C1A]">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {client.logoUrl && (
                      <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-1">
                        <img
                          src={client.logoUrl}
                          alt={client.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    )}
                    <h3 className="font-serif-display text-lg font-bold text-[#111827]">{client.name}</h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">“{client.testimonial}”</p>
                </div>
                {(client.contactPerson || client.contactRole) && (
                  <div className="mt-5 border-t border-[#E5E7EB] pt-3 text-xs">
                    {client.contactPerson && <p className="font-bold text-[#111827]">{client.contactPerson}</p>}
                    {client.contactRole && <p className="text-[#6B7280]">{client.contactRole}</p>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="rounded-2xl bg-[#2E2B7A] p-8 text-center text-white">
        <h2 className="font-serif-display text-2xl font-bold">
          Looking for a Pan-India Print &amp; Gifting Rate Contract?
        </h2>
        <button
          type="button"
          onClick={() => navigate('/contact')}
          className="mt-4 rounded-xl bg-[#F08C1A] px-6 py-3 text-sm font-bold text-white hover:bg-[#C26100]"
        >
          Connect With Our Corporate Desk
        </button>
      </div>
    </div>
  );
};

export const GalleryPage: React.FC<CorporatePageProps> = ({ bootstrap, navigate }) => {
  const [filter, setFilter] = useState<'All' | 'Printing' | 'Corporate Gifting' | 'Branding' | 'Zodiac Forms'>('All');

  const items = bootstrap.products.filter((p) => {
    if (filter === 'All') return true;
    if (filter === 'Zodiac Forms') return p.brand === 'Zodiac Forms' || p.brand === 'Both';
    return p.category === filter;
  });

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[#D1D5DB] bg-white p-7 shadow-xs">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#C26100]">
            Production Showcase
          </p>
          <h1 className="mt-1 font-serif-display text-3xl font-bold text-[#111827]">
            Kompass Print &amp; Zodiac Forms Portfolio Gallery
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['All', 'Printing', 'Corporate Gifting', 'Branding', 'Zodiac Forms'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  filter === cat
                    ? cat === 'Zodiac Forms'
                      ? 'bg-[#9B1C1C] text-white'
                      : 'bg-[#2E2B7A] text-white'
                    : 'border border-[#D1D5DB] bg-[#F7F8FA] text-[#111827]'
                }`}
              >
                {cat}
              </button>
            ),
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.slice(0, 18).map((item) => (
          <div
            key={item.id}
            onClick={() => navigate(`/products/${item.slug}`)}
            className="group cursor-pointer overflow-hidden rounded-2xl border border-[#D1D5DB] bg-white shadow-xs"
          >
            <div className="relative aspect-[4/3] overflow-hidden bg-[#F1F3F6]">
              <img
                src={item.images[0]}
                alt={item.name}
                loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <span className="absolute left-3 top-3 rounded bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#2E2B7A] shadow-xs">
                {item.subcategory}
              </span>
            </div>
            <div className="p-4">
              <h2 className="font-serif-display text-lg font-bold text-[#111827] group-hover:text-[#2E2B7A]">
                {item.name}
              </h2>
              <p className="mt-1 text-xs text-[#4B5563]">{item.material}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ContactPage: React.FC<CorporatePageProps> = ({ bootstrap }) => {
  const contact = bootstrap.settings.contact;
  const [form, setForm] = useState({
    name: '',
    companyName: '',
    email: '',
    phone: '',
    productInterest: '',
    message: '',
  });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await api.submitInquiry({ ...form, type: 'contact' });
      setStatus(res.message);
      setForm({ name: '', companyName: '', email: '', phone: '', productInterest: '', message: '' });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setBusy(false);
    }
  };

  const whatsappUrl = `https://wa.me/${contact.whatsappNumber}?text=${encodeURIComponent(
    'Hello Kompass Print & Zodiac Forms! I have a corporate print/gifting inquiry.',
  )}`;

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Editable Contact Info & Map */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[#D1D5DB] bg-white p-7 shadow-xs space-y-4">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2E2B7A]">
              Direct Production &amp; Sales Desk
            </p>
            <h1 className="font-serif-display text-3xl font-bold text-[#111827]">
              Contact Kompass Print &amp; Zodiac Forms
            </h1>

            <div className="space-y-3 pt-2 text-sm text-[#4B5563]">
              <p className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#2E2B7A]" />
                <span>{contact.address}</span>
              </p>
              <p className="flex items-center gap-3 font-mono font-bold text-[#111827]">
                <Phone className="h-5 w-5 shrink-0 text-[#2E2B7A]" />
                {contact.phone}
              </p>
              <p className="flex items-center gap-3">
                <Mail className="h-5 w-5 shrink-0 text-[#2E2B7A]" />
                {contact.email}
              </p>
              <p className="flex items-center gap-3">
                <Clock className="h-5 w-5 shrink-0 text-[#2E2B7A]" />
                {contact.businessHours}
              </p>
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#257A1E] px-5 py-3 text-sm font-bold text-white hover:bg-[#14532D]"
            >
              <MessageCircle className="h-4 w-4" />
              Start WhatsApp Quick Chat
            </a>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#D1D5DB] bg-white shadow-xs">
            <iframe
              title="Kompass Print Mumbai Production Facility Map"
              src={`https://www.google.com/maps?q=${encodeURIComponent(contact.mapsQuery)}&output=embed`}
              className="h-64 w-full border-0"
              loading="lazy"
            />
          </div>
        </div>

        {/* Right: Contact / Inquiry Form */}
        <div className="rounded-2xl border border-[#D1D5DB] bg-white p-7 shadow-xs lg:col-span-7">
          <h2 className="font-serif-display text-2xl font-bold text-[#111827]">
            Send Us Your Print, Gifting or Signage Brief
          </h2>
          <p className="mt-1 text-sm text-[#4B5563]">
            Our Mumbai corporate account desk responds within 4 business hours with volume pricing
            and dispatch estimates.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              required
              placeholder="Your Name *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="Company Name"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Email Address *"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Phone / WhatsApp *"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="Products / Services Interested In"
              value={form.productInterest}
              onChange={(e) => setForm({ ...form, productInterest: e.target.value })}
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm sm:col-span-2"
            />
            <textarea
              required
              rows={5}
              placeholder="Share quantity, specs, delivery city, and timeline *"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm sm:col-span-2"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2E2B7A] px-6 py-3 text-sm font-bold text-white hover:bg-[#171165]"
              >
                <Send className="h-4 w-4" />
                {busy ? 'Sending…' : 'Send Corporate Inquiry'}
              </button>
              {status && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#257A1E]">
                  <CheckCircle2 className="h-4 w-4" />
                  {status}
                </span>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
