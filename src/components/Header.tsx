import React, { useState } from 'react';
import {
  ChevronDown,
  Menu,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { SiteSettingsMap, UserProfile } from '../types';

interface HeaderProps {
  currentPath: string;
  navigate: (to: string) => void;
  brandAssets: Record<string, string>;
  settings?: SiteSettingsMap;
  cartCount: number;
  user: UserProfile | null;
}

const PRINTING_LINKS = [
  'Visiting Cards',
  'Letterheads',
  'Envelopes',
  'Pre-Printed Invoices',
  'Bill Books',
  'Voucher Pads',
  'Challan Books',
  'Pamphlets',
  'Catalogues',
  'Notebooks',
  'Books',
  'Dot Matrix Continuous Printing Stationery',
];

export const Header: React.FC<HeaderProps> = ({
  currentPath,
  navigate,
  brandAssets,
  settings,
  cartCount,
  user,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);

  const phone = settings?.contact?.phone || '+91 98200 12345';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#D1D5DB] bg-white/95 backdrop-blur-md">
      {/* Top Sister-Brand Utility Bar */}
      <div className="border-b border-[#E5E7EB] bg-[#F7F8FA]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#4B5563]">Commercial Forms Division:</span>
            <button
              type="button"
              onClick={() => navigate('/products?brand=Zodiac%20Forms')}
              className="flex items-center gap-2 rounded-md border border-[#FEE2E2] bg-white px-2 py-0.5 transition hover:border-[#9B1C1C]"
              title="Explore Zodiac Forms Commercial Printing Division"
            >
              {brandAssets.zodiacLogo ? (
                <img
                  src={brandAssets.zodiacLogo}
                  alt="Zodiac Forms"
                  className="h-5 w-auto object-contain"
                />
              ) : (
                <span className="font-bold text-[#9B1C1C]">ZODIAC FORMS</span>
              )}
            </button>
            <span className="hidden items-center gap-1 text-[#257A1E] font-semibold md:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#257A1E]" />
              GST-Ready B2B Procurement · Pan-India Dispatch
            </span>
          </div>

          <div className="flex items-center gap-4 font-medium text-[#4B5563]">
            <button
              type="button"
              onClick={() => navigate('/track-order')}
              className="transition hover:text-[#2E2B7A]"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => navigate('/clients')}
              className="hidden transition hover:text-[#2E2B7A] sm:inline"
            >
              Our Clients
            </button>
            <button
              type="button"
              onClick={() => navigate('/gallery')}
              className="hidden transition hover:text-[#2E2B7A] md:inline"
            >
              Gallery
            </button>
            <button
              type="button"
              onClick={() => navigate('/about')}
              className="hidden transition hover:text-[#2E2B7A] md:inline"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="hidden transition hover:text-[#2E2B7A] sm:inline"
            >
              Contact
            </button>
            <a
              href={`tel:${phone.replace(/[^+\d]/g, '')}`}
              className="inline-flex items-center gap-1 font-mono font-semibold text-[#111827] hover:text-[#2E2B7A]"
            >
              <Phone className="h-3.5 w-3.5 text-[#2E2B7A]" />
              {phone}
            </a>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Unmodified Kompass Print Logo */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex shrink-0 items-center gap-2 focus:outline-none"
          aria-label="Kompass Print Home"
        >
          {brandAssets.kompassLogo ? (
            <img
              src={brandAssets.kompassLogo}
              alt="Kompass Print — Printing, Branding & Corporate Gifting"
              className="h-11 w-auto object-contain sm:h-12"
            />
          ) : (
            <span className="font-serif-display text-xl font-bold text-[#2E2B7A]">
              KOMPASS PRINT
            </span>
          )}
        </button>

        {/* Primary Desktop Navigation */}
        <nav className="hidden items-center gap-1 lg:flex">
          <button
            type="button"
            onClick={() => navigate('/')}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              currentPath === '/' || currentPath === '/about'
                ? 'bg-[#ECEBFF] text-[#171165]'
                : 'text-[#111827] hover:bg-[#F1F3F6] hover:text-[#2E2B7A]'
            }`}
          >
            About Us
          </button>

          <button
            type="button"
            onClick={() => navigate('/home')}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              currentPath === '/home'
                ? 'bg-[#ECEBFF] text-[#171165]'
                : 'text-[#111827] hover:bg-[#F1F3F6] hover:text-[#2E2B7A]'
            }`}
          >
            Home
          </button>

          <div
            className="relative"
            onMouseEnter={() => setPrintMenuOpen(true)}
            onMouseLeave={() => setPrintMenuOpen(false)}
          >
            <button
              type="button"
              onClick={() => navigate('/printing')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                currentPath === '/printing' || currentPath.startsWith('/products')
                  ? 'bg-[#ECEBFF] text-[#171165]'
                  : 'text-[#111827] hover:bg-[#F1F3F6] hover:text-[#2E2B7A]'
              }`}
            >
              Printing
              <ChevronDown className="h-4 w-4 opacity-70" />
            </button>

            {printMenuOpen && (
              <div className="absolute left-0 top-full z-50 w-[520px] pt-1">
                <div className="rounded-xl border border-[#D1D5DB] bg-white p-5 shadow-xl">
                  <div className="mb-3 flex items-center justify-between border-b border-[#E5E7EB] pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#2E2B7A]">
                      Commercial &amp; Office Printing (12 Lines)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPrintMenuOpen(false);
                        navigate('/categories');
                      }}
                      className="text-xs font-semibold text-[#C26100] hover:underline"
                    >
                      All Categories →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PRINTING_LINKS.map((sub) => {
                      const isZodiac = [
                        'Pre-Printed Invoices',
                        'Bill Books',
                        'Voucher Pads',
                        'Challan Books',
                        'Dot Matrix Continuous Printing Stationery',
                      ].includes(sub);
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => {
                            setPrintMenuOpen(false);
                            navigate(`/printing?subcategory=${encodeURIComponent(sub)}`);
                          }}
                          className="flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#111827] transition hover:bg-[#F7F8FA]"
                        >
                          <span className="truncate">{sub}</span>
                          {isZodiac && (
                            <span className="ml-2 shrink-0 rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[10px] font-bold text-[#9B1C1C]">
                              Zodiac
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('/corporate-gifting')}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              currentPath === '/corporate-gifting'
                ? 'bg-[#DCFCE7] text-[#14532D]'
                : 'text-[#111827] hover:bg-[#F1F3F6] hover:text-[#257A1E]'
            }`}
          >
            Corporate Gifting
          </button>
          <button
            type="button"
            onClick={() => navigate('/branding')}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              currentPath === '/branding'
                ? 'bg-[#FFEDD5] text-[#7C2D12]'
                : 'text-[#111827] hover:bg-[#F1F3F6] hover:text-[#C26100]'
            }`}
          >
            Branding
          </button>
          <button
            type="button"
            onClick={() => navigate('/zodiac-forms')}
            className={`rounded-lg px-3 py-2 text-sm font-bold transition ${
              currentPath === '/zodiac-forms'
                ? 'bg-[#9B1C1C] text-white'
                : 'text-[#9B1C1C] hover:bg-[#FEE2E2]'
            }`}
          >
            Zodiac Forms
          </button>
          <button
            type="button"
            onClick={() => navigate('/studio')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-bold transition ${
              currentPath.startsWith('/studio') || currentPath.startsWith('/mockup-preview')
                ? 'bg-[#2E2B7A] text-white'
                : 'bg-[#ECEBFF] text-[#171165] hover:bg-[#2E2B7A] hover:text-white'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Studio
          </button>
        </nav>

        {/* Search + Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <form onSubmit={handleSearch} className="relative hidden xl:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoices, bottles, cards…"
              className="w-48 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] py-2 pl-9 pr-3 text-xs font-medium text-[#111827] placeholder-[#6B7280] focus:border-[#2E2B7A] focus:bg-white focus:outline-none"
            />
          </form>

          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className={`hidden items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition sm:inline-flex ${
                currentPath.startsWith('/admin')
                  ? 'border-[#2E2B7A] bg-[#2E2B7A] text-white'
                  : 'border-[#2E2B7A]/30 bg-[#ECEBFF] text-[#171165] hover:bg-[#2E2B7A] hover:text-white'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Admin
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate(user ? '/dashboard' : '/login')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-semibold text-[#111827] transition hover:border-[#2E2B7A] hover:text-[#2E2B7A]"
          >
            <User className="h-4 w-4" />
            <span className="hidden sm:inline">
              {user ? user.name?.split(' ')[0] || 'Account' : 'Login'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/cart')}
            className="relative inline-flex items-center gap-1.5 rounded-lg bg-[#2E2B7A] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#171165]"
            aria-label="Shopping Cart"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F08C1A] px-1 font-mono text-[11px] font-bold text-white tabular-nums">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg border border-[#D1D5DB] p-2 text-[#111827] lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E5E7EB] bg-white px-4 py-4 lg:hidden">
          <form onSubmit={handleSearch} className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 38 product lines…"
              className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] py-2.5 pl-9 pr-3 text-sm"
            />
          </form>
          <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
            {[
              { label: 'About Us (First Page)', to: '/' },
              { label: 'Home Showcase', to: '/home' },
              { label: 'All Products', to: '/products' },
              { label: 'Categories', to: '/categories' },
              { label: 'Printing (12)', to: '/printing' },
              { label: 'Corporate Gifting (18)', to: '/corporate-gifting' },
              { label: 'Branding (8)', to: '/branding' },
              { label: 'Zodiac Forms', to: '/zodiac-forms' },
              { label: 'Customization Studio', to: '/studio' },
              { label: 'Track Order', to: '/track-order' },
              { label: 'Our Clients', to: '/clients' },
              { label: 'Gallery', to: '/gallery' },
              { label: 'Contact Us', to: '/contact' },
              ...(user?.role === 'admin' ? [{ label: 'Admin Dashboard', to: '/admin' }] : []),
            ].map((item) => (
              <button
                key={item.to}
                type="button"
                onClick={() => {
                  navigate(item.to);
                  setMobileOpen(false);
                }}
                className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2.5 text-left text-[#111827] hover:border-[#2E2B7A] hover:text-[#2E2B7A]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
