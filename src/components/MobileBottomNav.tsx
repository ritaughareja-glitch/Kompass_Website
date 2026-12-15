import React from 'react';
import { Home, LayoutGrid, PackageCheck, Sparkles } from 'lucide-react';

interface MobileBottomNavProps {
  currentPath: string;
  navigate: (to: string) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ currentPath, navigate }) => {
  const items = [
    {
      label: 'About Us',
      to: '/',
      icon: Home,
      match: (p: string) => p === '/' || p === '/about' || p === '/home',
    },
    {
      label: 'Catalog',
      to: '/products',
      icon: LayoutGrid,
      match: (p: string) =>
        p.startsWith('/products') ||
        p.startsWith('/categories') ||
        p === '/printing' ||
        p === '/corporate-gifting' ||
        p === '/branding' ||
        p === '/zodiac-forms',
    },
    {
      label: 'Studio',
      to: '/studio',
      icon: Sparkles,
      match: (p: string) => p.startsWith('/studio') || p.startsWith('/mockup-preview'),
    },
    {
      label: 'Orders',
      to: '/track-order',
      icon: PackageCheck,
      match: (p: string) => p.startsWith('/track-order') || p.startsWith('/dashboard'),
    },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#D1D5DB] bg-white/95 backdrop-blur-md lg:hidden">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.match(currentPath);
        return (
          <button
            key={item.to}
            type="button"
            onClick={() => navigate(item.to)}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-bold transition ${
              active ? 'text-[#2E2B7A]' : 'text-[#6B7280]'
            }`}
          >
            <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
