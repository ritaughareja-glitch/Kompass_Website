import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export const ScrollToTopButton: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const threshold = Math.min(280, Math.max(160, window.innerHeight * 0.35));
      setVisible(window.scrollY > threshold);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Scroll back to top"
      title="Back to top"
      className="fixed right-4 bottom-20 z-50 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#2E2B7A] px-3.5 py-2.5 text-xs font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#171165] focus:outline-none focus:ring-2 focus:ring-[#2E2B7A] focus:ring-offset-2 lg:right-6 lg:bottom-6"
    >
      <ArrowUp className="h-4 w-4" />
      <span className="hidden sm:inline">Top</span>
    </button>
  );
};
