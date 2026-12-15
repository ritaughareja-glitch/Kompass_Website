import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ImagePlus,
  Minus,
  Pause,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type { Banner, UserProfile } from '../types';

interface BannerCarouselProps {
  banners: Banner[];
  navigate: (to: string) => void;
  user: UserProfile | null;
  onBannersChanged: () => Promise<void>;
}

interface BannerDraft {
  id?: number;
  title: string;
  subtitle: string;
  badgeText: string;
  badgeTone: 'primary' | 'secondary' | 'tertiary' | 'zodiac';
  imageUrl: string;
  linkUrl: string;
  sortOrder: number;
  enabled: boolean;
}

export const BannerCarousel: React.FC<BannerCarouselProps> = ({
  banners,
  navigate,
  user,
  onBannersChanged,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [editorDraft, setEditorDraft] = useState<BannerDraft | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (slideIdx >= banners.length && banners.length > 0) {
      setSlideIdx(0);
    }
  }, [banners.length, slideIdx]);

  useEffect(() => {
    if (paused || editorDraft || banners.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % banners.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [paused, editorDraft, banners.length]);

  const activeBanner = banners[slideIdx] || banners[0];

  const badgeToneClass = (tone?: string) => {
    if (tone === 'zodiac') return 'bg-[#9B1C1C] text-white';
    if (tone === 'secondary') return 'bg-[#257A1E] text-white';
    if (tone === 'tertiary') return 'bg-[#C26100] text-white';
    return 'bg-[#2E2B7A] text-white';
  };

  const openAddBanner = () => {
    setBannerError(null);
    setEditorDraft({
      title: '',
      subtitle: '',
      badgeText: 'Featured Offer',
      badgeTone: 'primary',
      imageUrl: '',
      linkUrl: '/products',
      sortOrder: banners.length + 1,
      enabled: true,
    });
  };

  const openEditCurrent = () => {
    if (!activeBanner) return;
    setBannerError(null);
    setEditorDraft({
      id: activeBanner.id,
      title: activeBanner.title,
      subtitle: activeBanner.subtitle,
      badgeText: activeBanner.badgeText,
      badgeTone: activeBanner.badgeTone,
      imageUrl: activeBanner.imageUrl,
      linkUrl: activeBanner.linkUrl,
      sortOrder: activeBanner.sortOrder,
      enabled: activeBanner.enabled,
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editorDraft) return;
    setUploadingPhoto(true);
    setBannerError(null);
    try {
      const res = await api.adminUploadMedia(file);
      setEditorDraft({ ...editorDraft, imageUrl: res.url });
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorDraft) return;
    if (!editorDraft.imageUrl.trim()) {
      setBannerError('Please upload a banner photo or provide an image URL.');
      return;
    }
    setSaving(true);
    setBannerError(null);
    try {
      await api.adminSaveBanner(
        {
          title: editorDraft.title,
          subtitle: editorDraft.subtitle,
          badgeText: editorDraft.badgeText,
          badgeTone: editorDraft.badgeTone,
          imageUrl: editorDraft.imageUrl,
          linkUrl: editorDraft.linkUrl,
          sortOrder: editorDraft.sortOrder,
          enabled: editorDraft.enabled,
        },
        editorDraft.id,
      );
      await onBannersChanged();
      setEditorDraft(null);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to save banner.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveCurrent = async () => {
    if (!activeBanner || banners.length <= 1) return;
    setSaving(true);
    setBannerError(null);
    try {
      await api.adminDeleteBanner(activeBanner.id);
      setSlideIdx(0);
      await onBannersChanged();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to remove banner.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="border-b border-[#D1D5DB] bg-white">
      {activeBanner ? (
        <div className="relative h-[340px] w-full overflow-hidden bg-[#111827] sm:h-[400px] lg:h-[430px]">
          <img
            src={activeBanner.imageUrl}
            alt={activeBanner.title}
            className="h-full w-full object-cover opacity-85 transition duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#111827]/85 via-[#111827]/55 to-transparent" />

          <div className="absolute inset-0 mx-auto flex max-w-[1440px] flex-col justify-between px-4 py-7 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold uppercase tracking-wider shadow-sm ${badgeToneClass(activeBanner.badgeTone)}`}
              >
                {activeBanner.badgeText}
              </span>

              <div className="flex items-center gap-2">
                <span className="hidden rounded-md bg-black/45 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-white backdrop-blur-xs sm:inline">
                  Slide {slideIdx + 1} / {banners.length}
                </span>
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="rounded-lg bg-black/45 p-2 text-white backdrop-blur-xs transition hover:bg-black/70"
                  aria-label={paused ? 'Play banner carousel' : 'Pause banner carousel'}
                >
                  {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSlideIdx((prev) => (prev - 1 + banners.length) % banners.length)
                  }
                  className="rounded-lg bg-black/45 p-2 text-white backdrop-blur-xs transition hover:bg-black/70"
                  aria-label="Previous banner"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % banners.length)}
                  className="rounded-lg bg-black/45 p-2 text-white backdrop-blur-xs transition hover:bg-black/70"
                  aria-label="Next banner"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="max-w-2xl space-y-3">
              <h2 className="font-serif-display text-2xl font-bold leading-tight text-white sm:text-3xl lg:text-4xl">
                {activeBanner.title}
              </h2>
              {activeBanner.subtitle && (
                <p className="text-sm font-medium text-[#E5E7EB] sm:text-base">
                  {activeBanner.subtitle}
                </p>
              )}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigate(activeBanner.linkUrl || '/products')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#F08C1A] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#C26100]"
                >
                  Explore Offer
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {banners.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSlideIdx(i)}
                  className={`h-2 rounded-full transition-all ${
                    i === slideIdx ? 'w-10 bg-[#F08C1A]' : 'w-2.5 bg-white/50 hover:bg-white'
                  }`}
                  aria-label={`Banner slide ${i + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex h-52 items-center justify-center bg-[#F1F3F6] text-sm text-[#4B5563]">
          No active banners configured.
        </div>
      )}

      {/* Inline Admin Controls right on Home / First Page to Increase, Decrease & Change Banners */}
      {isAdmin && (
        <div className="border-t border-[#E5E7EB] bg-[#ECEBFF]/55">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 font-bold text-[#171165]">
              <ImagePlus className="h-4 w-4" />
              <span>Home Banner Controls ({banners.length} Active)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openAddBanner}
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-lg bg-[#257A1E] px-3 py-1.5 font-bold text-white hover:bg-[#14532D]"
              >
                <Plus className="h-3.5 w-3.5" />
                Increase (+ Add Banner)
              </button>
              <button
                type="button"
                onClick={handleRemoveCurrent}
                disabled={saving || banners.length <= 1}
                className="inline-flex items-center gap-1 rounded-lg border border-[#9B1C1C]/40 bg-white px-3 py-1.5 font-bold text-[#9B1C1C] hover:bg-[#FEE2E2] disabled:opacity-40"
                title={banners.length <= 1 ? 'At least 1 banner must remain active' : 'Remove current banner'}
              >
                <Minus className="h-3.5 w-3.5" />
                Decrease (Remove Slide #{slideIdx + 1})
              </button>
              <button
                type="button"
                onClick={openEditCurrent}
                disabled={!activeBanner}
                className="inline-flex items-center gap-1 rounded-lg bg-[#2E2B7A] px-3 py-1.5 font-bold text-white hover:bg-[#171165]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Change This Banner
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/banners')}
                className="rounded-lg border border-[#2E2B7A]/30 bg-white px-3 py-1.5 font-bold text-[#2E2B7A] hover:bg-[#ECEBFF]"
              >
                All Banners Page →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Add / Edit Banner Modal */}
      {editorDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="font-serif-display text-xl font-bold text-[#111827]">
                {editorDraft.id ? 'Change Home Banner Slide' : 'Add New Home Banner Slide'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorDraft(null)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F1F3F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDraft} className="mt-4 space-y-4 text-xs">
              {/* Photo Upload + Preview */}
              <div className="space-y-2">
                <label className="block font-bold uppercase tracking-wider text-[#4B5563]">
                  Banner Photo (Upload from Computer or Paste URL)
                </label>
                {editorDraft.imageUrl && (
                  <div className="relative overflow-hidden rounded-xl border border-[#D1D5DB]">
                    <img
                      src={editorDraft.imageUrl}
                      alt="Banner preview"
                      className="h-36 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setEditorDraft({ ...editorDraft, imageUrl: '' })}
                      className="absolute right-2 top-2 rounded-lg bg-[#9B1C1C] p-1.5 text-white shadow-sm"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2E2B7A] px-3.5 py-2 font-bold text-white hover:bg-[#171165]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingPhoto ? 'Uploading Photo…' : 'Upload Banner Photo'}
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    placeholder="Or paste image URL (https://…)"
                    value={editorDraft.imageUrl}
                    onChange={(e) => setEditorDraft({ ...editorDraft, imageUrl: e.target.value })}
                    className="flex-1 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-[#4B5563]">Banner Headline *</label>
                  <input
                    required
                    value={editorDraft.title}
                    onChange={(e) => setEditorDraft({ ...editorDraft, title: e.target.value })}
                    placeholder="e.g. Diwali Corporate Gifting — Custom Logo Engraving"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-[#4B5563]">Subtitle</label>
                  <input
                    value={editorDraft.subtitle}
                    onChange={(e) => setEditorDraft({ ...editorDraft, subtitle: e.target.value })}
                    placeholder="Short value proposition shown under headline"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#4B5563]">Badge Text</label>
                  <input
                    value={editorDraft.badgeText}
                    onChange={(e) => setEditorDraft({ ...editorDraft, badgeText: e.target.value })}
                    className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#4B5563]">Badge Color</label>
                  <select
                    value={editorDraft.badgeTone}
                    onChange={(e) =>
                      setEditorDraft({ ...editorDraft, badgeTone: e.target.value as any })
                    }
                    className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-semibold"
                  >
                    <option value="primary">Kompass Purple</option>
                    <option value="secondary">Kompass Green</option>
                    <option value="tertiary">Kompass Orange</option>
                    <option value="zodiac">Zodiac Crimson</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#4B5563]">Button Destination</label>
                  <input
                    value={editorDraft.linkUrl}
                    onChange={(e) => setEditorDraft({ ...editorDraft, linkUrl: e.target.value })}
                    placeholder="/products or /studio"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#4B5563]">Slide Order</label>
                  <input
                    type="number"
                    min={1}
                    value={editorDraft.sortOrder}
                    onChange={(e) =>
                      setEditorDraft({ ...editorDraft, sortOrder: Number(e.target.value) || 1 })
                    }
                    className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono"
                  />
                </div>
              </div>

              {bannerError && (
                <div className="rounded-lg bg-[#FEE2E2] p-2.5 font-semibold text-[#7F1D1D]">
                  {bannerError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditorDraft(null)}
                  className="rounded-lg border border-[#D1D5DB] px-4 py-2 font-bold text-[#111827]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingPhoto}
                  className="rounded-lg bg-[#2E2B7A] px-5 py-2 font-bold text-white hover:bg-[#171165]"
                >
                  {saving ? 'Saving…' : editorDraft.id ? 'Update Banner' : 'Add Banner Slide'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
