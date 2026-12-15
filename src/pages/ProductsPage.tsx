import React, { useEffect, useMemo, useState } from 'react';
import { Filter, Search, SlidersHorizontal, X } from 'lucide-react';
import { api } from '../lib/api';
import { ProductCard } from '../components/ProductCard';
import type { BootstrapPayload, Product } from '../types';

interface ProductsPageProps {
  bootstrap: BootstrapPayload;
  navigate: (to: string) => void;
  searchParams: URLSearchParams;
  isCategoriesView?: boolean;
  presetCategory?: string;
  presetBrand?: string;
}

export const ProductsPage: React.FC<ProductsPageProps> = ({
  bootstrap,
  navigate,
  searchParams,
  isCategoriesView = false,
  presetCategory,
  presetBrand,
}) => {
  const [category, setCategory] = useState(presetCategory || searchParams.get('category') || 'All');
  const [brand, setBrand] = useState(presetBrand || searchParams.get('brand') || 'All');
  const [subcategory, setSubcategory] = useState(searchParams.get('subcategory') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [pricingModel, setPricingModel] = useState('All');
  const [customizableOnly, setCustomizableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc' | 'moq_asc'>('popular');
  const [products, setProducts] = useState<Product[]>(bootstrap.products);
  const [loading, setLoading] = useState(false);

  // Sync URL query params and dedicated route presets when navigated
  useEffect(() => {
    setCategory(presetCategory || searchParams.get('category') || 'All');
    setBrand(presetBrand || searchParams.get('brand') || 'All');
    setSubcategory(searchParams.get('subcategory') || '');
    setSearch(searchParams.get('search') || '');
  }, [searchParams, presetCategory, presetBrand]);

  useEffect(() => {
    let cancelled = false;
    const fetchFiltered = async () => {
      setLoading(true);
      try {
        const res = await api.listProducts({
          category: category !== 'All' ? category : undefined,
          brand: brand !== 'All' ? brand : undefined,
          subcategory: subcategory || undefined,
          search: search.trim() || undefined,
          pricingModel: pricingModel !== 'All' ? pricingModel : undefined,
          customizable: customizableOnly ? 'true' : undefined,
        });
        if (!cancelled) setProducts(res.products);
      } catch {
        // fallback to client filter of bootstrap catalog
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const timer = window.setTimeout(fetchFiltered, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [category, brand, subcategory, search, pricingModel, customizableOnly]);

  const sortedProducts = useMemo(() => {
    const copy = [...products];
    if (sortBy === 'price_asc') copy.sort((a, b) => a.basePrice - b.basePrice);
    if (sortBy === 'price_desc') copy.sort((a, b) => b.basePrice - a.basePrice);
    if (sortBy === 'moq_asc') copy.sort((a, b) => a.moq - b.moq);
    return copy;
  }, [products, sortBy]);

  const subcategoriesForCurrent = useMemo(() => {
    const set = new Set<string>();
    for (const p of bootstrap.products) {
      if (category === 'All' || p.category === category) {
        set.add(p.subcategory);
      }
    }
    return Array.from(set);
  }, [bootstrap.products, category]);

  const counts = bootstrap.categoryCounts;

  const resetFilters = () => {
    setCategory('All');
    setBrand('All');
    setSubcategory('');
    setSearch('');
    setPricingModel('All');
    setCustomizableOnly(false);
    navigate('/products');
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs sm:p-8">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2E2B7A]">
          {isCategoriesView ? 'Master B2B Category Directory' : 'Kompass Print & Zodiac Forms Catalog'}
        </p>
        <h1 className="mt-1 font-serif-display text-3xl font-bold text-[#111827]">
          {brand === 'Zodiac Forms'
            ? 'Zodiac Forms — Commercial Printing & Business Stationery'
            : category !== 'All'
              ? `${category} Catalog`
              : 'All Printing, Corporate Gifting & Branding Products'}
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-[#4B5563]">
          Filter across 38 customizable B2B product lines with transparent volume tiers, GST tax
          invoicing, and instant entry into our Live Mockup Studio.
        </p>

        {/* Category Pill Bar matching Stitch Products___Categories.html */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {[
            { label: `All Products (${counts['All'] ?? 38})`, cat: 'All', br: 'All' },
            { label: `Printing (${counts['Printing'] ?? 12})`, cat: 'Printing', br: 'All' },
            {
              label: `Corporate Gifting (${counts['Corporate Gifting'] ?? 18})`,
              cat: 'Corporate Gifting',
              br: 'All',
            },
            { label: `Branding (${counts['Branding'] ?? 8})`, cat: 'Branding', br: 'All' },
            {
              label: `Zodiac Forms (${counts['Zodiac Forms'] ?? 8})`,
              cat: 'All',
              br: 'Zodiac Forms',
              zodiac: true,
            },
          ].map((pill) => {
            const active =
              pill.zodiac ? brand === 'Zodiac Forms' : category === pill.cat && brand !== 'Zodiac Forms';
            return (
              <button
                key={pill.label}
                type="button"
                onClick={() => {
                  setCategory(pill.cat);
                  setBrand(pill.br);
                  setSubcategory('');
                }}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  active
                    ? pill.zodiac
                      ? 'bg-[#9B1C1C] text-white'
                      : 'bg-[#2E2B7A] text-white'
                    : pill.zodiac
                      ? 'border border-[#FEE2E2] bg-[#FEF2F2] text-[#9B1C1C] hover:border-[#9B1C1C]'
                      : 'border border-[#D1D5DB] bg-[#F7F8FA] text-[#111827] hover:border-[#2E2B7A]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Sidebar Filters + Product Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Sidebar Filters */}
        <aside className="space-y-6 lg:col-span-3">
          <div className="rounded-xl border border-[#D1D5DB] bg-white p-5 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[#111827]">
                <SlidersHorizontal className="h-4 w-4 text-[#2E2B7A]" />
                Filters
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#C26100] hover:underline"
              >
                Reset all
              </button>
            </div>

            {/* Search */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                Search SKU or Product
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="e.g. Bottle, NCR, SKU…"
                  className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] py-2 pl-9 pr-3 text-sm focus:border-[#2E2B7A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Brand Division */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                Brand Division
              </label>
              <div className="space-y-1.5 text-sm">
                {['All', 'Kompass Print', 'Zodiac Forms'].map((b) => (
                  <label key={b} className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="radio"
                      name="brandFilter"
                      checked={brand === b}
                      onChange={() => setBrand(b)}
                      className="accent-[#2E2B7A]"
                    />
                    <span className={b === 'Zodiac Forms' ? 'font-bold text-[#9B1C1C]' : 'font-medium text-[#111827]'}>
                      {b === 'All' ? 'Both Divisions' : b}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Pricing Model */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                Pricing Model
              </label>
              <select
                value={pricingModel}
                onChange={(e) => setPricingModel(e.target.value)}
                className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 text-sm font-medium text-[#111827]"
              >
                <option value="All">All Pricing Types</option>
                <option value="tiered">Quantity Tiered Pricing</option>
                <option value="fixed">Fixed Unit Pricing</option>
                <option value="quotation">Custom Quotation (RFQ)</option>
              </select>
            </div>

            {/* Customizable toggle */}
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#111827]">
              <input
                type="checkbox"
                checked={customizableOnly}
                onChange={(e) => setCustomizableOnly(e.target.checked)}
                className="h-4 w-4 accent-[#2E2B7A]"
              />
              Live Studio Customizable Only
            </label>

            {/* Subcategories */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                Product Line ({subcategoriesForCurrent.length})
              </label>
              <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                {subcategoriesForCurrent.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSubcategory(subcategory === sub ? '' : sub)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                      subcategory === sub
                        ? 'bg-[#ECEBFF] text-[#171165]'
                        : 'text-[#4B5563] hover:bg-[#F7F8FA] hover:text-[#111827]'
                    }`}
                  >
                    <span className="truncate">{sub}</span>
                    {subcategory === sub && <X className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Product Results Grid */}
        <div className="space-y-4 lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D1D5DB] bg-white px-4 py-3">
            <p className="text-xs font-semibold text-[#4B5563]">
              Showing{' '}
              <span className="font-mono font-bold text-[#111827]">{sortedProducts.length}</span>{' '}
              product lines
              {subcategory && (
                <span className="ml-2 rounded bg-[#ECEBFF] px-2 py-0.5 text-[#171165]">
                  {subcategory}
                </span>
              )}
            </p>
            <div className="flex items-center gap-2">
              <Filter className="h-3.5 w-3.5 text-[#6B7280]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-1.5 text-xs font-semibold text-[#111827]"
              >
                <option value="popular">Sort: Bestsellers &amp; Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="moq_asc">Lowest MOQ First</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-80 animate-pulse rounded-xl border border-[#D1D5DB] bg-white"
                />
              ))}
            </div>
          ) : sortedProducts.length === 0 ? (
            <div className="rounded-2xl border border-[#D1D5DB] bg-white p-12 text-center">
              <p className="font-serif-display text-xl font-bold text-[#111827]">
                No matching product lines found
              </p>
              <p className="mt-1 text-sm text-[#4B5563]">
                Try clearing a subcategory or searching by broader keywords like “Invoice”, “Bottle”, or “Signboard”.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-lg bg-[#2E2B7A] px-5 py-2.5 text-sm font-bold text-white"
              >
                Show All 38 Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {sortedProducts.map((product) => (
                <ProductCard key={product.id} product={product} navigate={navigate} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
