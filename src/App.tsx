import React, { useCallback, useEffect, useState } from 'react';
import { api } from './lib/api';
import { subscribeAuth } from './lib/firebase';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { StudioPage } from './pages/StudioPage';
import { CartCheckoutPage } from './pages/CartCheckoutPage';
import { AuthPage } from './pages/AuthPage';
import { CustomerDashboardPage, type CustomerSection } from './pages/CustomerDashboardPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { AboutPage, ClientsPage, ContactPage, GalleryPage } from './pages/CorporatePages';
import { AdminDashboardPage, type AdminSection } from './pages/AdminDashboardPage';
import type { BootstrapPayload, CartItemWithDetails, UserProfile } from './types';

function getCurrentLocation() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

export default function App() {
  const [loc, setLoc] = useState(getCurrentLocation);
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [cartItems, setCartItems] = useState<CartItemWithDetails[]>([]);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    window.history.pushState({}, '', `${url.pathname}${url.search}`);
    setLoc({ pathname: url.pathname, search: url.search });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setLoc(getCurrentLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await api.getBootstrap();
      setBootstrap(data);
      setBootError(null);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Unable to connect to storefront catalog.');
    }
  }, []);

  const refreshUserAndCart = useCallback(async () => {
    try {
      const [meRes, cartRes] = await Promise.all([api.getMe(), api.getCart()]);
      setUser(meRes.user);
      setCartItems(cartRes.items);
    } catch {
      setUser(null);
      setCartItems([]);
    }
  }, []);

  const refreshCartOnly = useCallback(async () => {
    try {
      const cartRes = await api.getCart();
      setCartItems(cartRes.items);
    } catch {
      setCartItems([]);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    return subscribeAuth((firebaseUser) => {
      if (firebaseUser) {
        refreshUserAndCart();
      } else {
        setUser(null);
        setCartItems([]);
      }
    });
  }, [refreshUserAndCart]);

  // Dynamic SEO page titles per dedicated route
  useEffect(() => {
    const p = loc.pathname.replace(/\/+$/, '') || '/';
    if (p === '/' || p === '/about')
      document.title = 'About Us | Kompass Print & Zodiac Forms — B2B Printing & Corporate Gifting';
    else if (p === '/home')
      document.title = 'Storefront Home | Kompass Print & Zodiac Forms';
    else if (p === '/printing')
      document.title = 'Commercial Printing | Kompass Print & Zodiac Forms';
    else if (p === '/corporate-gifting')
      document.title = 'Corporate Gifting & Apparel | Kompass Print';
    else if (p === '/branding')
      document.title = 'Branding & Signage | Kompass Print';
    else if (p === '/zodiac-forms')
      document.title = 'Zodiac Forms — Business Forms & Continuous Stationery';
    else if (p === '/products')
      document.title = 'All Products Catalog | Kompass Print & Zodiac Forms';
    else if (p === '/categories')
      document.title = 'Product Categories | Kompass Print & Zodiac Forms';
    else if (p === '/studio' || p === '/mockup-preview')
      document.title = 'Interactive Product Customization Studio | Kompass Print';
    else if (p === '/cart')
      document.title = 'Shopping Cart | Kompass Print & Zodiac Forms';
    else if (p === '/checkout')
      document.title = 'B2B GST Checkout | Kompass Print & Zodiac Forms';
    else if (p === '/clients')
      document.title = 'Our Clients & Testimonials | Kompass Print & Zodiac Forms';
    else if (p === '/gallery')
      document.title = 'Production Gallery | Kompass Print & Zodiac Forms';
    else if (p === '/contact')
      document.title = 'Contact Us & Bulk RFQ | Kompass Print & Zodiac Forms';
    else if (p === '/track-order')
      document.title = 'Track Your Order | Kompass Print & Zodiac Forms';
    else if (p.startsWith('/dashboard'))
      document.title = 'Customer Dashboard | Kompass Print';
    else if (p.startsWith('/admin'))
      document.title = 'Admin Operations Console | Kompass Print & Zodiac Forms';
  }, [loc.pathname]);

  const searchParams = new URLSearchParams(loc.search);

  if (bootError && !bootstrap) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA] p-6">
        <div className="max-w-md rounded-2xl border border-[#D1D5DB] bg-white p-8 text-center shadow-sm">
          <h1 className="font-serif-display text-2xl font-bold text-[#2E2B7A]">
            Kompass Print &amp; Zodiac Forms
          </h1>
          <p className="mt-2 text-sm text-[#4B5563]">{bootError}</p>
          <button
            type="button"
            onClick={loadBootstrap}
            className="mt-5 rounded-xl bg-[#2E2B7A] px-5 py-2.5 text-sm font-bold text-white"
          >
            Retry Loading Storefront
          </button>
        </div>
      </div>
    );
  }

  if (!bootstrap) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F8FA] p-6">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#ECEBFF] border-t-[#2E2B7A]" />
        <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-wider text-[#2E2B7A]">
          Loading Kompass Print &amp; Zodiac Forms…
        </p>
      </div>
    );
  }

  const renderPage = () => {
    const path = loc.pathname.replace(/\/+$/, '') || '/';

    // First page is About Us (with full Banner Carousel + inline admin banner controls)
    if (path === '/' || path === '/about') {
      return (
        <AboutPage
          bootstrap={bootstrap}
          navigate={navigate}
          user={user}
          onBannersChanged={loadBootstrap}
        />
      );
    }

    // Dedicated Storefront Home showcase page
    if (path === '/home') {
      return (
        <HomePage
          bootstrap={bootstrap}
          navigate={navigate}
          user={user}
          onBannersChanged={loadBootstrap}
        />
      );
    }

    // Dedicated division & catalog pages
    if (path === '/printing') {
      return (
        <ProductsPage
          bootstrap={bootstrap}
          navigate={navigate}
          searchParams={searchParams}
          presetCategory="Printing"
        />
      );
    }
    if (path === '/corporate-gifting') {
      return (
        <ProductsPage
          bootstrap={bootstrap}
          navigate={navigate}
          searchParams={searchParams}
          presetCategory="Corporate Gifting"
        />
      );
    }
    if (path === '/branding') {
      return (
        <ProductsPage
          bootstrap={bootstrap}
          navigate={navigate}
          searchParams={searchParams}
          presetCategory="Branding"
        />
      );
    }
    if (path === '/zodiac-forms') {
      return (
        <ProductsPage
          bootstrap={bootstrap}
          navigate={navigate}
          searchParams={searchParams}
          presetBrand="Zodiac Forms"
        />
      );
    }
    if (path === '/products') {
      return <ProductsPage bootstrap={bootstrap} navigate={navigate} searchParams={searchParams} />;
    }
    if (path === '/categories') {
      return (
        <ProductsPage
          bootstrap={bootstrap}
          navigate={navigate}
          searchParams={searchParams}
          isCategoriesView
        />
      );
    }
    if (path.startsWith('/products/')) {
      const slug = decodeURIComponent(path.slice('/products/'.length));
      return (
        <ProductDetailPage
          slug={slug}
          navigate={navigate}
          user={user}
          onCartUpdated={refreshCartOnly}
        />
      );
    }

    // Corporate & info pages
    if (path === '/clients') return <ClientsPage bootstrap={bootstrap} navigate={navigate} />;
    if (path === '/gallery') return <GalleryPage bootstrap={bootstrap} navigate={navigate} />;
    if (path === '/contact') return <ContactPage bootstrap={bootstrap} navigate={navigate} />;
    if (path === '/track-order') return <OrderTrackingPage searchParams={searchParams} />;

    // Customization Studio & Mockup Preview
    if (path === '/studio' || path === '/mockup-preview') {
      return (
        <StudioPage
          bootstrap={bootstrap}
          navigate={navigate}
          searchParams={searchParams}
          user={user}
          onCartUpdated={refreshCartOnly}
          isMockupPreviewMode={path === '/mockup-preview'}
        />
      );
    }

    // Separate Shopping Cart page vs GST Checkout page
    if (path === '/cart' || path === '/checkout') {
      return (
        <CartCheckoutPage
          mode={path === '/checkout' ? 'checkout' : 'cart'}
          navigate={navigate}
          user={user}
          cartItems={cartItems}
          onCartUpdated={refreshCartOnly}
          settings={bootstrap.settings}
          initialCouponCode={searchParams.get('coupon') || undefined}
        />
      );
    }

    // Auth pages
    if (path === '/login' || path === '/register') {
      return (
        <AuthPage
          mode={path === '/register' ? 'register' : 'login'}
          navigate={navigate}
          searchParams={searchParams}
          brandAssets={bootstrap.brandAssets}
          user={user}
          onAuthComplete={refreshUserAndCart}
        />
      );
    }

    // Separate Customer Dashboard pages (/dashboard, /dashboard/designs, /dashboard/drive, /dashboard/profile)
    if (path === '/dashboard' || path.startsWith('/dashboard/')) {
      const sub = path.replace(/^\/dashboard\/?/, '');
      const customerSection: CustomerSection =
        sub === 'designs'
          ? 'designs'
          : sub === 'drive'
            ? 'drive'
            : sub === 'profile'
              ? 'profile'
              : 'orders';
      return (
        <CustomerDashboardPage
          activeSection={customerSection}
          navigate={navigate}
          user={user}
          settings={bootstrap.settings}
          onProfileUpdated={refreshUserAndCart}
          onSignedOut={() => {
            setUser(null);
            setCartItems([]);
          }}
        />
      );
    }

    // Separate Admin Console pages (/admin, /admin/products, /admin/orders, /admin/artwork, /admin/banners, /admin/clients, /admin/inquiries, /admin/settings)
    if (path === '/admin' || path.startsWith('/admin/')) {
      const sub = path.replace(/^\/admin\/?/, '');
      const validSections: AdminSection[] = [
        'overview',
        'products',
        'orders',
        'artwork',
        'banners',
        'clients',
        'inquiries',
        'settings',
      ];
      const adminSection: AdminSection = validSections.includes(sub as AdminSection)
        ? (sub as AdminSection)
        : 'overview';
      return (
        <AdminDashboardPage
          activeSection={adminSection}
          navigate={navigate}
          user={user}
          onStorefrontDataChanged={loadBootstrap}
        />
      );
    }

    return (
      <AboutPage
        bootstrap={bootstrap}
        navigate={navigate}
        user={user}
        onBannersChanged={loadBootstrap}
      />
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#111827]">
      <Header
        currentPath={loc.pathname}
        navigate={navigate}
        brandAssets={bootstrap.brandAssets}
        settings={bootstrap.settings}
        cartCount={cartItems.length}
        user={user}
      />

      <main className="flex-1">{renderPage()}</main>

      <Footer
        navigate={navigate}
        brandAssets={bootstrap.brandAssets}
        settings={bootstrap.settings}
      />
      <ScrollToTopButton />
      <MobileBottomNav currentPath={loc.pathname} navigate={navigate} />
    </div>
  );
}
