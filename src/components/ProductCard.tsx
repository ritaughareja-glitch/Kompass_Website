import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { formatINR, type Product } from '../types';

interface ProductCardProps {
  product: Product;
  navigate: (to: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, navigate }) => {
  const isZodiac = product.brand === 'Zodiac Forms';
  const coverImage = product.images[0];

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#D1D5DB] bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#2E2B7A]/40 hover:shadow-md">
      <div
        onClick={() => navigate(`/products/${product.slug}`)}
        className="relative aspect-[4/3] cursor-pointer overflow-hidden bg-[#F1F3F6]"
      >
        {coverImage && (
          <img
            src={coverImage}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide shadow-xs ${
              isZodiac
                ? 'bg-[#FEE2E2] text-[#7F1D1D]'
                : product.brand === 'Both'
                  ? 'bg-[#FFEDD5] text-[#7C2D12]'
                  : 'bg-[#ECEBFF] text-[#171165]'
            }`}
          >
            {product.brand === 'Both' ? 'Kompass · Zodiac' : product.brand}
          </span>
        </div>
        <span className="absolute bottom-2.5 right-2.5 rounded-md bg-white/95 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#111827] shadow-xs">
          MOQ {product.moq}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
          {product.category} · {product.subcategory}
        </p>
        <h3
          onClick={() => navigate(`/products/${product.slug}`)}
          className="mt-1 cursor-pointer font-serif-display text-base font-bold leading-snug text-[#111827] transition group-hover:text-[#2E2B7A]"
        >
          {product.name}
        </h3>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4B5563]">
          {product.subtitle}
        </p>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline justify-between border-t border-[#E5E7EB] pt-3">
            <div>
              <span className="text-[11px] font-medium text-[#6B7280]">
                {product.pricingModel === 'quotation' ? 'Est. Starting' : 'Starting from'}
              </span>
              <div className="font-mono text-base font-bold text-[#2E2B7A] tabular-nums">
                {formatINR(product.basePrice)}
                <span className="ml-1 text-[11px] font-normal text-[#6B7280]">+ GST</span>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#257A1E]">
              {product.productionTime.split('·')[0]}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => navigate(`/studio?product=${product.slug}`)}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#2E2B7A] bg-[#ECEBFF] px-2.5 py-2 text-xs font-bold text-[#171165] transition hover:bg-[#2E2B7A] hover:text-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Customize
            </button>
            <button
              type="button"
              onClick={() => navigate(`/products/${product.slug}`)}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2E2B7A] px-2.5 py-2 text-xs font-bold text-white transition hover:bg-[#171165]"
            >
              Details
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
