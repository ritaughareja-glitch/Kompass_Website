import React from 'react';
import { Mail, MapPin, MessageCircle, Phone, Clock } from 'lucide-react';
import type { SiteSettingsMap } from '../types';

interface FooterProps {
  navigate: (to: string) => void;
  brandAssets: Record<string, string>;
  settings?: SiteSettingsMap;
}

export const Footer: React.FC<FooterProps> = ({ navigate, brandAssets, settings }) => {
  const contact = settings?.contact;
  const whatsappUrl = `https://wa.me/${contact?.whatsappNumber || '919820012345'}?text=${encodeURIComponent(
    'Hello Kompass Print & Zodiac Forms, I would like a B2B quote.',
  )}`;

  return (
    <footer className="border-t border-[#D1D5DB] bg-[#111827] pb-24 text-[#D1D5DB] lg:pb-10">
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Dual Brand Identities */}
          <div className="space-y-4">
            <div className="inline-flex flex-col gap-3 rounded-xl bg-white p-3.5 shadow-xs">
              {brandAssets.kompassLogo && (
                <img
                  src={brandAssets.kompassLogo}
                  alt="Kompass Print"
                  className="h-10 w-auto object-contain object-left"
                />
              )}
              <div className="border-t border-[#E5E7EB] pt-2.5">
                {brandAssets.zodiacLogo && (
                  <img
                    src={brandAssets.zodiacLogo}
                    alt="Zodiac Forms"
                    className="h-7 w-auto object-contain object-left"
                  />
                )}
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[#9CA3AF]">
              Commercial Printing, Corporate Gifting, Turnkey Brand Signage, and Zodiac Forms
              Industrial Business Stationery across India.
            </p>
            <p className="font-mono text-xs text-[#9CA3AF]">
              GSTIN: {contact?.gstin || '27AABCK8842R1Z9'} · www.kompassprint.com
            </p>
          </div>

          {/* Column 2: Product Pillars */}
          <div>
            <h4 className="font-serif-display text-base font-bold text-white">
              Divisions &amp; Catalog
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              {[
                { label: 'Commercial & Office Printing (12)', to: '/printing' },
                { label: 'Corporate Gifting & Apparel (18)', to: '/corporate-gifting' },
                { label: 'Signage & Brand Rollouts (8)', to: '/branding' },
                { label: 'Zodiac Forms Business Stationery', to: '/zodiac-forms' },
                { label: 'Interactive Customization Studio', to: '/studio' },
                { label: 'All Product Categories', to: '/categories' },
              ].map((item) => (
                <li key={item.to}>
                  <button
                    type="button"
                    onClick={() => navigate(item.to)}
                    className="text-left text-[#D1D5DB] transition hover:text-[#F08C1A]"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Procurement & Support */}
          <div>
            <h4 className="font-serif-display text-base font-bold text-white">
              B2B Procurement
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              {[
                { label: 'About Kompass & Zodiac', to: '/' },
                { label: 'Storefront Home Showcase', to: '/home' },
                { label: 'Our Enterprise Clients', to: '/clients' },
                { label: 'Production Gallery', to: '/gallery' },
                { label: 'Track Order Status', to: '/track-order' },
                { label: 'Customer Dashboard', to: '/dashboard' },
                { label: 'Request Bulk Quote / Contact', to: '/contact' },
              ].map((item) => (
                <li key={item.to}>
                  <button
                    type="button"
                    onClick={() => navigate(item.to)}
                    className="text-left text-[#D1D5DB] transition hover:text-[#F08C1A]"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Live Contact Details */}
          <div className="space-y-3 text-sm">
            <h4 className="font-serif-display text-base font-bold text-white">
              Mumbai HQ &amp; Pan-India Desk
            </h4>
            <p className="flex items-start gap-2.5 text-[#D1D5DB]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F08C1A]" />
              <span>
                {contact?.address ||
                  'Plot 42, MIDC Central Road, Andheri East, Mumbai, Maharashtra 400093'}
              </span>
            </p>
            <p className="flex items-center gap-2.5 font-mono text-xs text-white">
              <Phone className="h-4 w-4 shrink-0 text-[#F08C1A]" />
              {contact?.phone || '+91 98200 12345'}
            </p>
            <p className="flex items-center gap-2.5 text-[#D1D5DB]">
              <Mail className="h-4 w-4 shrink-0 text-[#F08C1A]" />
              {contact?.email || 'orders@kompassprint.com'}
            </p>
            <p className="flex items-center gap-2.5 text-xs text-[#9CA3AF]">
              <Clock className="h-4 w-4 shrink-0 text-[#F08C1A]" />
              {contact?.businessHours || 'Monday – Saturday · 9:30 AM to 7:00 PM IST'}
            </p>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#257A1E] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1E6318]"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Quick Quote
            </a>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-[#1F2937] pt-6 text-xs text-[#9CA3AF] sm:flex-row">
          <p>
            © {new Date().getFullYear()} Kompass Print &amp; Zodiac Forms. All rights reserved.
          </p>
          <p>Serving {contact?.cities || 'Mumbai · Bengaluru · Delhi NCR · Pune · Ahmedabad'}</p>
        </div>
      </div>
    </footer>
  );
};
