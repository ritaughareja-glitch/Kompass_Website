import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileCode2,
  FileText,
  HardDrive,
  Image as ImageIcon,
  MessageSquareWarning,
  Move,
  Redo2,
  RotateCw,
  Save,
  ShoppingBag,
  Sparkles,
  Type,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  downloadDriveFileAsDataUrl,
  listDriveArtworkFiles,
  uploadBlobToDrive,
  type DriveFileItem,
} from '../lib/drive';
import { exportPrintReadyProofPdf, exportProofSvg } from '../lib/pdf-export';
import { DriveConfirmModal } from '../components/DriveConfirmModal';
import {
  computeTierUnitPriceClient,
  formatINR,
  type ArtworkFile,
  type BootstrapPayload,
  type DesignParams,
  type Product,
  type UserProfile,
} from '../types';

interface StudioPageProps {
  bootstrap: BootstrapPayload;
  navigate: (to: string) => void;
  searchParams: URLSearchParams;
  user: UserProfile | null;
  onCartUpdated: () => Promise<void>;
  isMockupPreviewMode?: boolean;
}

const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.svg', '.pdf'];

const DEFAULT_PARAMS: DesignParams = {
  x: 0,
  y: 0,
  scale: 100,
  rotation: 0,
  bleedMm: 3,
  safeAreaMm: 5,
  opacity: 100,
};

export const StudioPage: React.FC<StudioPageProps> = ({
  bootstrap,
  navigate,
  searchParams,
  user,
  onCartUpdated,
  isMockupPreviewMode = false,
}) => {
  const products = bootstrap.products;
  const initialSlug = searchParams.get('product') || 'custom-ceramic-coffee-mug';
  const initialProduct =
    products.find((p) => p.slug === initialSlug) ||
    products.find((p) => p.slug === 'custom-ceramic-coffee-mug') ||
    products[0];

  const [selectedProduct, setSelectedProduct] = useState<Product>(initialProduct);
  const [selectedColor, setSelectedColor] = useState(
    searchParams.get('color') || initialProduct.colors[0]?.name || 'Pure White',
  );
  const [selectedSize, setSelectedSize] = useState(initialProduct.sizes[0] || 'Standard');
  const [printingMethod, setPrintingMethod] = useState(
    initialProduct.printingMethods[0] || 'HD Sublimation',
  );
  const [quantity, setQuantity] = useState(
    Math.max(initialProduct.moq, Number(searchParams.get('qty')) || initialProduct.moq),
  );

  // Customization State
  const [customText, setCustomText] = useState('YOUR COMPANY NAME');
  const [textColor, setTextColor] = useState('#2E2B7A');
  const [fontFamily, setFontFamily] = useState('Raleway');
  const [productView, setProductView] = useState<'front' | 'back' | 'angle'>('front');
  const [params, setParams] = useState<DesignParams>(DEFAULT_PARAMS);
  const [history, setHistory] = useState<DesignParams[]>([DEFAULT_PARAMS]);
  const [historyIdx, setHistoryIdx] = useState(0);

  // Guides & Zoom
  const [showSafeArea, setShowSafeArea] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [previewModalOpen, setPreviewModalOpen] = useState(isMockupPreviewMode);

  // Artwork & Saved Design Persistence
  const [uploadedArtwork, setUploadedArtwork] = useState<ArtworkFile | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [logoNaturalSize, setLogoNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [savedDesignId, setSavedDesignId] = useState<number | null>(null);
  const [approvalStatus, setApprovalStatus] = useState<'draft' | 'changes_requested' | 'approved'>(
    'draft',
  );
  const [customerNotes, setCustomerNotes] = useState('');
  const [mockupDataUrl, setMockupDataUrl] = useState<string | null>(null);

  // UI Status & Feedback
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // Gemini AI Pre-Press Review
  const [aiBusy, setAiBusy] = useState(false);
  const [aiReview, setAiReview] = useState<{
    readinessScore: number;
    contrastCheck: string;
    printMethodAdvice: string;
    placementTip: string;
    suggestedTaglines: string[];
  } | null>(null);

  // Google Drive State + Confirmation Modal
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[] | null>(null);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveConfirm, setDriveConfirm] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [driveBusy, setDriveBusy] = useState(false);

  // Canvas & Drag Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const activeColorHex = useMemo(() => {
    const found = selectedProduct.colors.find((c) => c.name === selectedColor);
    return found?.hex || '#FFFFFF';
  }, [selectedProduct, selectedColor]);

  const unitPrice = computeTierUnitPriceClient(selectedProduct, quantity);
  const lineTotal = unitPrice * quantity;

  const commitParams = useCallback(
    (next: DesignParams) => {
      setParams(next);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        return [...sliced.slice(-24), next];
      });
      setHistoryIdx((idx) => Math.min(idx + 1, 24));
    },
    [historyIdx],
  );

  const handleUndo = () => {
    if (historyIdx > 0) {
      const nextIdx = historyIdx - 1;
      setHistoryIdx(nextIdx);
      setParams(history[nextIdx]);
    }
  };

  const handleRedo = () => {
    if (historyIdx < history.length - 1) {
      const nextIdx = historyIdx + 1;
      setHistoryIdx(nextIdx);
      setParams(history[nextIdx]);
    }
  };

  const handleProductSwitch = (slug: string) => {
    const prod = products.find((p) => p.slug === slug);
    if (!prod) return;
    setSelectedProduct(prod);
    setSelectedColor(prod.colors[0]?.name || 'Standard');
    setSelectedSize(prod.sizes[0] || 'Standard');
    setPrintingMethod(prod.printingMethods[0] || 'Standard Print');
    setQuantity(prod.moq);
    setSavedDesignId(null);
    setApprovalStatus('draft');
    setAiReview(null);
  };

  // ==================== REALISTIC HTML5 CANVAS MOCKUP COMPOSITOR ====================
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 760;
    const H = 560;
    canvas.width = W;
    canvas.height = H;

    let cancelled = false;

    const loadImage = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    (async () => {
      // Studio tabletop backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#F7F8FA');
      grad.addColorStop(1, '#E7EAF0');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Soft studio floor shadow
      ctx.save();
      ctx.fillStyle = 'rgba(17, 24, 39, 0.08)';
      ctx.beginPath();
      ctx.ellipse(W / 2, H - 56, 230, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Load product photo
      const prodImgUrl = selectedProduct.images[0];
      const prodImg = prodImgUrl ? await loadImage(prodImgUrl) : null;
      if (cancelled) return;

      ctx.save();
      // Perspective / view transform
      if (productView === 'angle') {
        ctx.translate(W / 2, H / 2);
        ctx.transform(0.94, -0.04, 0.06, 0.96, 0, 0);
        ctx.translate(-W / 2, -H / 2);
      } else if (productView === 'back') {
        ctx.translate(W / 2, H / 2);
        ctx.scale(0.96, 0.96);
        ctx.translate(-W / 2, -H / 2);
      }

      // Draw product showcase card / silhouette with chosen colour accent
      const cardX = 115;
      const cardY = 48;
      const cardW = 530;
      const cardH = 440;

      ctx.shadowColor = 'rgba(17, 24, 39, 0.14)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 20);
      ctx.fill();
      ctx.shadowColor = 'transparent';

      // Render product photograph inside rounded frame
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cardX + 12, cardY + 12, cardW - 24, cardH - 24, 14);
      ctx.clip();

      if (prodImg) {
        const scale = Math.max((cardW - 24) / prodImg.width, (cardH - 24) / prodImg.height);
        const dw = prodImg.width * scale;
        const dh = prodImg.height * scale;
        ctx.drawImage(prodImg, W / 2 - dw / 2, cardY + 12 + (cardH - 24 - dh) / 2, dw, dh);
      }

      // Subtle product finish colour glaze (keeps photo realistic while reflecting swatch choice)
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = activeColorHex === '#FFFFFF' ? 'rgba(255,255,255,0)' : `${activeColorHex}38`;
      ctx.fillRect(cardX + 12, cardY + 12, cardW - 24, cardH - 24);
      ctx.globalCompositeOperation = 'source-over';

      // Print surface imprint plaque / realistic overlay zone
      const zoneW = 280;
      const zoneH = 220;
      const zoneX = W / 2 - zoneW / 2;
      const zoneY = cardY + (cardH - zoneH) / 2;

      // Subtle translucent backing so logo + text look realistically printed on the product
      ctx.fillStyle =
        activeColorHex === '#111827' || activeColorHex === '#2E2B7A' || activeColorHex === '#9B1C1C'
          ? `${activeColorHex}D8`
          : 'rgba(255, 255, 255, 0.84)';
      ctx.beginPath();
      ctx.roundRect(zoneX, zoneY, zoneW, zoneH, 12);
      ctx.fill();

      // Safe-area & bleed guides (dashed orange matching Stitch Studio)
      if (showSafeArea) {
        ctx.save();
        ctx.strokeStyle = '#F08C1A';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(zoneX + 10, zoneY + 10, zoneW - 20, zoneH - 20);
        ctx.setLineDash([]);
        ctx.fillStyle = '#C26100';
        ctx.font = '600 10px "Spline Sans Mono", monospace';
        ctx.fillText(
          `SAFE PRINT AREA (${selectedProduct.printAreaMm}) · ${params.bleedMm}mm BLEED`,
          zoneX + 12,
          zoneY + 24,
        );
        ctx.restore();
      }

      // Clip customer artwork to print zone
      ctx.save();
      ctx.beginPath();
      ctx.rect(zoneX + 6, zoneY + 6, zoneW - 12, zoneH - 12);
      ctx.clip();

      const cx = W / 2 + params.x;
      const cy = cardY + cardH / 2 + params.y;
      ctx.translate(cx, cy);
      ctx.rotate((params.rotation * Math.PI) / 180);
      ctx.globalAlpha = params.opacity / 100;

      // Perspective sheen when in 3D angle
      if (productView === 'angle') {
        ctx.transform(1, -0.05, 0.05, 1, 0, 0);
      }

      // Draw customer logo if uploaded
      if (logoPreviewUrl) {
        const logoImg = await loadImage(logoPreviewUrl);
        if (!cancelled && logoImg) {
          const maxDim = 115 * (params.scale / 100);
          const ratio = Math.min(maxDim / logoImg.width, maxDim / logoImg.height);
          const lw = logoImg.width * ratio;
          const lh = logoImg.height * ratio;
          const yOffset = customText.trim() ? -18 : 0;
          ctx.drawImage(logoImg, -lw / 2, -lh / 2 + yOffset, lw, lh);
        }
      }

      // Draw custom imprint text
      if (customText.trim()) {
        const fontSize = Math.max(12, Math.round(20 * (params.scale / 100)));
        ctx.font = `700 ${fontSize}px "${fontFamily}", sans-serif`;
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const ty = logoPreviewUrl ? 48 * (params.scale / 100) : 0;
        ctx.fillText(customText.slice(0, 44), 0, ty);
      }

      ctx.restore(); // end print zone clip
      ctx.restore(); // end card clip

      // Subtle product spec watermark at bottom of stage
      ctx.fillStyle = '#4B5563';
      ctx.font = '600 11px "Spline Sans Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        `${selectedProduct.brand.toUpperCase()} · ${selectedProduct.sku} · VIEW: ${productView.toUpperCase()} · ${selectedColor}`,
        cardX + 8,
        H - 18,
      );

      if (approvalStatus === 'approved') {
        ctx.fillStyle = '#DCFCE7';
        ctx.beginPath();
        ctx.roundRect(W - 220, 20, 195, 28, 6);
        ctx.fill();
        ctx.fillStyle = '#14532D';
        ctx.font = '700 11px "Raleway", sans-serif';
        ctx.fillText('✓ CUSTOMER PROOF APPROVED', W - 208, 38);
      }

      ctx.restore();

      try {
        setMockupDataUrl(canvas.toDataURL('image/png'));
      } catch {
        // tainted canvas fallback if external CORS image blocks toDataURL
        setMockupDataUrl(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    selectedProduct,
    selectedColor,
    activeColorHex,
    customText,
    textColor,
    fontFamily,
    productView,
    params,
    showSafeArea,
    logoPreviewUrl,
    approvalStatus,
  ]);

  // ==================== FILE UPLOAD (PRESERVING ORIGINAL ARTWORK) ====================
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusBanner(null);

    const ext = '.' + (file.name.split('.').pop()?.toLowerCase() || '');
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setStatusBanner({
        type: 'err',
        text: 'Unsupported file format. Please upload PNG, JPG, JPEG, SVG, or PDF (max 10 MB).',
      });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setStatusBanner({ type: 'err', text: 'File exceeds the 10 MB maximum upload limit.' });
      return;
    }

    // Create local preview immediately for PNG/JPG/SVG
    let natW: number | undefined;
    let natH: number | undefined;
    if (file.type.startsWith('image/')) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
      setLogoPreviewUrl(dataUrl);
      const dims = await new Promise<{ w: number; h: number }>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => resolve({ w: 0, h: 0 });
        img.src = dataUrl;
      });
      if (dims.w > 0) {
        natW = dims.w;
        natH = dims.h;
        setLogoNaturalSize(dims);
      }
    } else {
      setLogoPreviewUrl(null);
      setLogoNaturalSize(null);
    }

    if (!user) {
      setStatusBanner({
        type: 'ok',
        text: `Loaded "${file.name}" for live preview. Sign in to securely archive the original print artwork on our server.`,
      });
      return;
    }

    setUploading(true);
    try {
      const res = await api.uploadArtwork(file, 'original_logo', natW, natH);
      setUploadedArtwork(res.artwork);
      setStatusBanner({
        type: 'ok',
        text: `Original file "${res.artwork.originalFileName}" preserved securely (${res.artwork.colorProfile}).`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Artwork upload failed.',
      });
    } finally {
      setUploading(false);
    }
  };

  // ==================== GOOGLE DRIVE IMPORT & BACKUP ====================
  const handleBrowseDrive = async () => {
    if (!user) {
      navigate('/login?next=/studio');
      return;
    }
    setDriveLoading(true);
    setStatusBanner(null);
    try {
      const files = await listDriveArtworkFiles();
      setDriveFiles(files);
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to browse Google Drive.',
      });
    } finally {
      setDriveLoading(false);
    }
  };

  const handleImportDriveFile = async (file: DriveFileItem) => {
    setDriveLoading(true);
    try {
      if (file.mimeType.startsWith('image/')) {
        const dataUrl = await downloadDriveFileAsDataUrl(file.id);
        setLogoPreviewUrl(dataUrl);
      }
      const reg = await api.registerDriveArtwork({
        originalFileName: file.name,
        mimeType: file.mimeType,
        fileSizeBytes: Number(file.size) || 0,
        fileCategory: 'original_artwork',
        driveFileId: file.id,
        driveWebViewLink: file.webViewLink,
      });
      setUploadedArtwork(reg.artwork);
      setDriveFiles(null);
      setStatusBanner({
        type: 'ok',
        text: `Imported "${file.name}" from Google Drive and linked to your proof.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to import file from Google Drive.',
      });
    } finally {
      setDriveLoading(false);
    }
  };

  const requestSaveProofToDrive = () => {
    if (!user) {
      navigate('/login?next=/studio');
      return;
    }
    if (!mockupDataUrl) {
      setStatusBanner({ type: 'err', text: 'Canvas mockup image is not ready to export yet.' });
      return;
    }
    setDriveConfirm({
      open: true,
      title: 'Save Mockup Proof to Google Drive',
      description: `This will upload "${selectedProduct.sku}-mockup-proof.png" to your Google Drive account and link its Drive file ID to your Kompass Print design record.`,
      confirmLabel: 'Upload Proof to Drive',
      action: async () => {
        const resp = await fetch(mockupDataUrl);
        const blob = await resp.blob();
        const uploaded = await uploadBlobToDrive(
          blob,
          `${selectedProduct.sku}-mockup-proof.png`,
          'image/png',
        );
        await api.registerDriveArtwork({
          originalFileName: uploaded.name,
          mimeType: 'image/png',
          fileSizeBytes: blob.size,
          fileCategory: 'generated_mockup',
          driveFileId: uploaded.id,
          driveWebViewLink: uploaded.webViewLink,
        });
        setStatusBanner({
          type: 'ok',
          text: `Saved "${uploaded.name}" to your Google Drive!`,
        });
      },
    });
  };

  // ==================== SAVE / APPROVE / CART / QUOTATION ====================
  const persistDesign = async (
    nextApproval: 'draft' | 'changes_requested' | 'approved' = approvalStatus,
  ) => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/studio?product=${selectedProduct.slug}`)}`);
      return null;
    }
    setSaving(true);
    setStatusBanner(null);
    try {
      const res = await api.saveDesign(
        {
          productId: selectedProduct.id,
          selectedColor,
          selectedSize,
          quantity,
          printingMethod,
          customText,
          textColor,
          fontFamily,
          productView,
          params,
          originalArtworkId: uploadedArtwork?.id ?? null,
          mockupDataUrl,
          approvalStatus: nextApproval,
          customerNotes,
        },
        savedDesignId,
      );
      setSavedDesignId(res.design.id);
      setApprovalStatus(res.design.approvalStatus);
      setStatusBanner({
        type: 'ok',
        text:
          nextApproval === 'approved'
            ? `Proof #${res.design.id} approved! You can now add it to cart or submit a formal quotation.`
            : nextApproval === 'changes_requested'
              ? `Revision request logged on Proof #${res.design.id}. Our pre-press team will follow up.`
              : `Design #${res.design.id} saved to your Customer Dashboard.`,
      });
      return res.design;
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save custom design.',
      });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleAddApprovedToCart = async () => {
    const design = await persistDesign('approved');
    if (!design) return;
    await api.addToCart({
      productId: selectedProduct.id,
      designId: design.id,
      quantity,
      selectedColor,
      selectedSize,
      printingMethod,
    });
    await onCartUpdated();
    navigate('/cart');
  };

  const handleSubmitQuotation = async () => {
    const design = await persistDesign(approvalStatus === 'approved' ? 'approved' : 'draft');
    if (!design || !user) return;
    setSaving(true);
    try {
      const res = await api.placeOrder({
        companyName: user.companyName || user.name || 'Corporate Buyer',
        contactName: user.name || 'Buyer',
        contactEmail: user.email,
        contactPhone: user.phone || '+91 98200 12345',
        gstin: user.gstin || '',
        deliveryAddress: user.address || 'Address to be finalized on quotation confirmation',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400093',
        orderType: 'quotation',
        paymentMethod: 'UPI QR Payment',
        directProductId: selectedProduct.id,
        directDesignId: design.id,
        directQuantity: quantity,
      });
      setStatusBanner({
        type: 'ok',
        text: `Quotation ${res.order.orderNumber} submitted with your custom mockup attached!`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit quotation.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAiPrePressReview = async () => {
    if (!user) {
      navigate('/login?next=/studio');
      return;
    }
    setAiBusy(true);
    setStatusBanner(null);
    try {
      const res = await api.requestAiDesignReview({
        productName: selectedProduct.name,
        material: selectedProduct.material,
        selectedColor,
        printingMethod,
        customText,
        textColor,
        hasUploadedLogo: Boolean(logoPreviewUrl || uploadedArtwork),
        logoFileName: uploadedArtwork?.originalFileName,
        scale: params.scale,
      });
      setAiReview(res.review);
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'AI Pre-Press Review unavailable right now.',
      });
    } finally {
      setAiBusy(false);
    }
  };

  // Drag directly on canvas stage
  const onCanvasMouseDown = (e: React.MouseEvent) => {
    draggingRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: params.x,
      origY: params.y,
    };
  };
  const onCanvasMouseMove = (e: React.MouseEvent) => {
    if (!draggingRef.current.active) return;
    const dx = Math.round((e.clientX - draggingRef.current.startX) / (zoom / 100));
    const dy = Math.round((e.clientY - draggingRef.current.startY) / (zoom / 100));
    setParams((prev) => ({
      ...prev,
      x: Math.max(-180, Math.min(180, draggingRef.current.origX + dx)),
      y: Math.max(-140, Math.min(140, draggingRef.current.origY + dy)),
    }));
  };
  const onCanvasMouseUp = () => {
    if (draggingRef.current.active) {
      draggingRef.current.active = false;
      commitParams(params);
    }
  };

  const downloadRasterPng = () => {
    if (!mockupDataUrl) return;
    const a = document.createElement('a');
    a.href = mockupDataUrl;
    a.download = `${selectedProduct.sku}-mockup-preview.png`;
    a.click();
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Studio Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D1D5DB] bg-white px-5 py-4 shadow-xs">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2E2B7A]">
            Kompass Print &amp; Zodiac Forms · Live Mockup Engine
          </p>
          <h1 className="font-serif-display text-2xl font-bold text-[#111827]">
            Product Customization Studio
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedProduct.slug}
            onChange={(e) => handleProductSwitch(e.target.value)}
            className="max-w-xs rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 text-xs font-bold text-[#111827]"
          >
            {products.map((p) => (
              <option key={p.id} value={p.slug}>
                [{p.brand === 'Zodiac Forms' ? 'Zodiac' : p.brand === 'Both' ? 'Kompass & Zodiac' : 'Kompass'}] {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleAiPrePressReview}
            disabled={aiBusy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#ECEBFF] px-3.5 py-2 text-xs font-bold text-[#171165] transition hover:bg-[#2E2B7A] hover:text-white disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {aiBusy ? 'Checking Print Specs…' : 'AI Pre-Press Check'}
          </button>

          <button
            type="button"
            onClick={() => setPreviewModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-bold text-[#111827] hover:border-[#2E2B7A]"
          >
            <Eye className="h-3.5 w-3.5" />
            Proof Preview
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold ${
            statusBanner.type === 'ok'
              ? 'border-[#257A1E]/30 bg-[#DCFCE7] text-[#14532D]'
              : 'border-[#9B1C1C]/30 bg-[#FEE2E2] text-[#7F1D1D]'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button type="button" onClick={() => setStatusBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Pane Studio Workspace matching Stitch Product_Customization_Studio.html */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT PANE: Upload, Text, Transform, Colors */}
        <div className="space-y-4 lg:col-span-3">
          {/* Upload Original Logo / Artwork */}
          <div className="rounded-xl border border-[#D1D5DB] bg-white p-4 shadow-xs space-y-3">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2E2B7A]">
              <Upload className="h-4 w-4" />
              1. Upload Logo / Artwork
            </h2>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#D1D5DB] bg-[#F7F8FA] p-4 text-center transition hover:border-[#2E2B7A] hover:bg-[#ECEBFF]/30">
              <ImageIcon className="h-6 w-6 text-[#2E2B7A]" />
              <span className="mt-1.5 text-xs font-bold text-[#111827]">
                {uploading ? 'Uploading securely…' : 'Click to upload Logo / Artwork'}
              </span>
              <span className="mt-0.5 text-[11px] text-[#6B7280]">
                PNG, JPG, JPEG, SVG, PDF · Max 10 MB
              </span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.svg,.pdf"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {uploadedArtwork && (
              <div className="rounded-lg bg-[#DCFCE7]/70 p-2.5 text-[11px] text-[#14532D]">
                <p className="truncate font-bold">✓ {uploadedArtwork.originalFileName}</p>
                <p>
                  {uploadedArtwork.colorProfile}
                  {logoNaturalSize ? ` · ${logoNaturalSize.w}×${logoNaturalSize.h}px` : ''}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={handleBrowseDrive}
              disabled={driveLoading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-bold text-[#111827] transition hover:border-[#2E2B7A] hover:text-[#2E2B7A]"
            >
              <HardDrive className="h-3.5 w-3.5 text-[#2E2B7A]" />
              {driveLoading ? 'Loading Google Drive…' : 'Import Artwork from Google Drive'}
            </button>

            {driveFiles && (
              <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] p-2">
                {driveFiles.length === 0 ? (
                  <p className="p-2 text-center text-[11px] text-[#6B7280]">
                    No PNG/JPG/SVG/PDF files found in Drive.
                  </p>
                ) : (
                  driveFiles.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleImportDriveFile(f)}
                      className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-[11px] font-semibold text-[#111827] hover:bg-white"
                    >
                      <span className="truncate">{f.name}</span>
                      <span className="ml-2 shrink-0 text-[#2E2B7A]">Use</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Custom Text */}
          <div className="rounded-xl border border-[#D1D5DB] bg-white p-4 shadow-xs space-y-3">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2E2B7A]">
              <Type className="h-4 w-4" />
              2. Custom Text &amp; Typography
            </h2>
            <input
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Enter company name or tagline"
              className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 text-xs font-semibold text-[#111827]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
                className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="Raleway">Raleway Sans</option>
                <option value="Playfair Display">Playfair Serif</option>
                <option value="Spline Sans Mono">Spline Mono</option>
                <option value="Georgia">Classic Serif</option>
              </select>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2 py-1">
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent"
                />
                <span className="font-mono text-[11px] text-[#4B5563]">{textColor}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['#2E2B7A', '#111827', '#FFFFFF', '#9B1C1C', '#257A1E', '#F08C1A'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setTextColor(hex)}
                  className={`h-6 w-6 rounded-full border ${
                    textColor === hex ? 'ring-2 ring-[#2E2B7A] ring-offset-1' : 'border-black/20'
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Set text color ${hex}`}
                />
              ))}
            </div>
          </div>

          {/* Artwork Placement & Transform Controls */}
          <div className="rounded-xl border border-[#D1D5DB] bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2E2B7A]">
                <Move className="h-4 w-4" />
                3. Position, Scale &amp; Rotate
              </h2>
              <button
                type="button"
                onClick={() => commitParams(DEFAULT_PARAMS)}
                className="text-[11px] font-bold text-[#C26100] hover:underline"
              >
                Center Reset
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <label className="block">
                <div className="flex justify-between font-semibold text-[#4B5563]">
                  <span>Size / Scale</span>
                  <span className="font-mono">{params.scale}%</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={190}
                  value={params.scale}
                  onChange={(e) => setParams({ ...params, scale: Number(e.target.value) })}
                  onMouseUp={() => commitParams(params)}
                  className="w-full accent-[#2E2B7A]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between font-semibold text-[#4B5563]">
                  <span className="inline-flex items-center gap-1">
                    <RotateCw className="h-3 w-3" /> Rotation
                  </span>
                  <span className="font-mono">{params.rotation}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={params.rotation}
                  onChange={(e) => setParams({ ...params, rotation: Number(e.target.value) })}
                  onMouseUp={() => commitParams(params)}
                  className="w-full accent-[#2E2B7A]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between font-semibold text-[#4B5563]">
                  <span>Horizontal Offset (X)</span>
                  <span className="font-mono">{params.x}px</span>
                </div>
                <input
                  type="range"
                  min={-140}
                  max={140}
                  value={params.x}
                  onChange={(e) => setParams({ ...params, x: Number(e.target.value) })}
                  onMouseUp={() => commitParams(params)}
                  className="w-full accent-[#2E2B7A]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between font-semibold text-[#4B5563]">
                  <span>Vertical Offset (Y)</span>
                  <span className="font-mono">{params.y}px</span>
                </div>
                <input
                  type="range"
                  min={-110}
                  max={110}
                  value={params.y}
                  onChange={(e) => setParams({ ...params, y: Number(e.target.value) })}
                  onMouseUp={() => commitParams(params)}
                  className="w-full accent-[#2E2B7A]"
                />
              </label>
            </div>
          </div>
        </div>

        {/* CENTER PANE: Interactive Canvas Mockup Stage */}
        <div className="space-y-4 lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-[#D1D5DB] bg-white shadow-xs">
            {/* Stage Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F7F8FA] px-4 py-2.5">
              <div className="flex items-center gap-1">
                {(['front', 'back', 'angle'] as const).map((view) => (
                  <button
                    key={view}
                    type="button"
                    onClick={() => setProductView(view)}
                    className={`rounded-md px-3 py-1 text-xs font-bold capitalize transition ${
                      productView === view
                        ? 'bg-[#2E2B7A] text-white'
                        : 'text-[#4B5563] hover:bg-white'
                    }`}
                  >
                    {view === 'angle' ? '3D Angle' : `${view} View`}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={historyIdx === 0}
                  className="rounded-md border border-[#D1D5DB] bg-white p-1.5 text-[#111827] disabled:opacity-40"
                  title="Undo"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={historyIdx >= history.length - 1}
                  className="rounded-md border border-[#D1D5DB] bg-white p-1.5 text-[#111827] disabled:opacity-40"
                  title="Redo"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(70, z - 10))}
                  className="rounded-md border border-[#D1D5DB] bg-white p-1.5 text-[#111827]"
                  title="Zoom Out"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-xs font-semibold text-[#4B5563]">{zoom}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(130, z + 10))}
                  className="rounded-md border border-[#D1D5DB] bg-white p-1.5 text-[#111827]"
                  title="Zoom In"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <label className="ml-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#C26100]">
                  <input
                    type="checkbox"
                    checked={showSafeArea}
                    onChange={(e) => setShowSafeArea(e.target.checked)}
                    className="accent-[#F08C1A]"
                  />
                  Safe Guides
                </label>
              </div>
            </div>

            {/* Interactive Canvas Container */}
            <div className="studio-grid-bg flex min-h-[420px] items-center justify-center overflow-hidden p-4">
              <canvas
                ref={canvasRef}
                onMouseDown={onCanvasMouseDown}
                onMouseMove={onCanvasMouseMove}
                onMouseUp={onCanvasMouseUp}
                onMouseLeave={onCanvasMouseUp}
                style={{ transform: `scale(${zoom / 100})` }}
                className="max-w-full cursor-move rounded-xl shadow-sm transition-transform"
              />
            </div>

            {/* Export & Cloud Sync Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-white px-4 py-3 text-xs">
              <span className="text-[11px] font-medium text-[#6B7280]">
                Tip: Drag directly on the canvas to position your logo &amp; text.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportPrintReadyProofPdf({
                      productName: selectedProduct.name,
                      sku: selectedProduct.sku,
                      brand: selectedProduct.brand,
                      selectedColor,
                      selectedSize,
                      quantity,
                      printingMethod,
                      printAreaMm: selectedProduct.printAreaMm,
                      customText,
                      bleedMm: params.bleedMm,
                      safeAreaMm: params.safeAreaMm,
                      approvalStatus,
                      mockupDataUrl,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-1.5 font-bold text-[#111827] hover:border-[#2E2B7A]"
                >
                  <FileText className="h-3.5 w-3.5 text-[#9B1C1C]" />
                  Export PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportProofSvg({
                      productName: selectedProduct.name,
                      sku: selectedProduct.sku,
                      selectedColorHex: activeColorHex,
                      customText,
                      textColor,
                      fontFamily,
                      logoDataUrl: logoPreviewUrl,
                      x: params.x,
                      y: params.y,
                      scale: params.scale,
                      rotation: params.rotation,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-1.5 font-bold text-[#111827] hover:border-[#2E2B7A]"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-[#2E2B7A]" />
                  Export SVG
                </button>
                <button
                  type="button"
                  onClick={downloadRasterPng}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-1.5 font-bold text-[#111827] hover:border-[#2E2B7A]"
                >
                  <Download className="h-3.5 w-3.5 text-[#257A1E]" />
                  PNG
                </button>
                <button
                  type="button"
                  onClick={requestSaveProofToDrive}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#ECEBFF] px-2.5 py-1.5 font-bold text-[#171165] hover:bg-[#2E2B7A] hover:text-white"
                >
                  <HardDrive className="h-3.5 w-3.5" />
                  Save to Drive
                </button>
              </div>
            </div>
          </div>

          {/* Gemini AI Pre-Press Advice Card */}
          {aiReview && (
            <div className="rounded-xl border border-[#2E2B7A]/30 bg-[#ECEBFF]/50 p-4 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#171165]">
                  <Sparkles className="h-4 w-4" />
                  AI Pre-Press Engineer Review
                </span>
                <span className="rounded bg-[#257A1E] px-2 py-0.5 font-mono font-bold text-white">
                  Print Readiness: {aiReview.readinessScore}/100
                </span>
              </div>
              <p className="text-[#111827]">
                <strong>Contrast:</strong> {aiReview.contrastCheck}
              </p>
              <p className="text-[#111827]">
                <strong>Method Fit:</strong> {aiReview.printMethodAdvice}
              </p>
              <p className="text-[#111827]">
                <strong>Placement:</strong> {aiReview.placementTip}
              </p>
              {aiReview.suggestedTaglines?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="font-bold text-[#4B5563]">Try Tagline:</span>
                  {aiReview.suggestedTaglines.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setCustomText(tag)}
                      className="rounded-md border border-[#2E2B7A]/30 bg-white px-2.5 py-1 font-semibold text-[#2E2B7A] hover:bg-[#2E2B7A] hover:text-white"
                    >
                      “{tag}”
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT PANE: Product Specs, Colour/Qty, Approval & Cart/Quote */}
        <div className="space-y-4 lg:col-span-3">
          <div className="rounded-xl border border-[#D1D5DB] bg-white p-4 shadow-xs space-y-4">
            <div>
              <span className="font-mono text-[11px] font-bold text-[#6B7280]">
                SKU: {selectedProduct.sku}
              </span>
              <h2 className="font-serif-display text-lg font-bold text-[#111827]">
                {selectedProduct.name}
              </h2>
              <p className="text-xs text-[#4B5563]">{selectedProduct.material}</p>
            </div>

            {/* Product Color Swatches */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                Product Colour: <span className="text-[#111827]">{selectedColor}</span>
              </label>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {selectedProduct.colors.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedColor(c.name)}
                    title={c.name}
                    className={`h-7 w-7 rounded-full border transition ${
                      selectedColor === c.name
                        ? 'ring-2 ring-[#2E2B7A] ring-offset-2'
                        : 'border-black/25'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            {/* Size & Method */}
            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                  Size / Format
                </label>
                <select
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-2 text-xs font-semibold"
                >
                  {selectedProduct.sizes.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                  Printing Method
                </label>
                <select
                  value={printingMethod}
                  onChange={(e) => setPrintingMethod(e.target.value)}
                  className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-2 text-xs font-semibold"
                >
                  {selectedProduct.printingMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                  Quantity (MOQ {selectedProduct.moq})
                </label>
                <input
                  type="number"
                  min={selectedProduct.moq}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(Math.max(selectedProduct.moq, Number(e.target.value) || selectedProduct.moq))
                  }
                  className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2 font-mono text-xs font-bold tabular-nums"
                />
              </div>
            </div>

            {/* Notes for Pre-Press */}
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                Pre-Press / Revision Notes
              </label>
              <textarea
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="Pantone reference, CorelDRAW (.cdr) prep request, special packaging…"
                className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-2.5 py-2 text-xs"
              />
            </div>

            {/* Live Pricing */}
            <div className="rounded-xl bg-[#F7F8FA] p-3.5 border border-[#E5E7EB]">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-[#4B5563]">Unit Rate</span>
                <span className="font-mono font-bold text-[#111827] tabular-nums">
                  {formatINR(unitPrice)}
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-xs font-bold text-[#111827]">Est. Subtotal</span>
                <span className="font-mono text-lg font-bold text-[#2E2B7A] tabular-nums">
                  {formatINR(lineTotal)}
                </span>
              </div>
              <p className="mt-1 text-[10px] text-[#6B7280]">
                Print-ready proof archived separately from original vector/logo file.
              </p>
            </div>

            {/* Step 7 & 8 Workflow Actions */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => persistDesign('draft')}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-bold text-[#111827] hover:border-[#2E2B7A]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Design
                </button>
                <button
                  type="button"
                  onClick={() => persistDesign('changes_requested')}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F08C1A] bg-[#FFEDD5]/60 px-3 py-2 text-xs font-bold text-[#7C2D12] hover:bg-[#FFEDD5]"
                >
                  <MessageSquareWarning className="h-3.5 w-3.5" />
                  Request Edit
                </button>
              </div>

              <button
                type="button"
                onClick={() => persistDesign('approved')}
                disabled={saving}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold text-white transition ${
                  approvalStatus === 'approved'
                    ? 'bg-[#257A1E]'
                    : 'bg-[#257A1E]/90 hover:bg-[#257A1E]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {approvalStatus === 'approved' ? 'Proof Approved ✓' : 'Approve Design Proof'}
              </button>

              <button
                type="button"
                onClick={handleAddApprovedToCart}
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2E2B7A] px-4 py-3 text-xs font-bold text-white shadow-xs transition hover:bg-[#171165]"
              >
                <ShoppingBag className="h-4 w-4" />
                Approve &amp; Add to Cart
              </button>

              <button
                type="button"
                onClick={handleSubmitQuotation}
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#2E2B7A] bg-[#ECEBFF] px-4 py-2.5 text-xs font-bold text-[#171165] transition hover:bg-[#2E2B7A] hover:text-white"
              >
                Submit Formal Quotation Request
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Proof Preview Modal */}
      {previewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-3xl rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <div>
                <h3 className="font-serif-display text-xl font-bold text-[#111827]">
                  Final Mockup Proof Inspection
                </h3>
                <p className="text-xs text-[#4B5563]">
                  {selectedProduct.name} · {selectedColor} · {selectedSize} · {quantity} units
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                className="rounded-lg border border-[#D1D5DB] px-3 py-1.5 text-xs font-bold"
              >
                Close
              </button>
            </div>
            <div className="mt-4 flex justify-center rounded-xl bg-[#F7F8FA] p-4">
              {mockupDataUrl ? (
                <img
                  src={mockupDataUrl}
                  alt="Final Mockup Proof"
                  className="max-h-[420px] rounded-lg border border-[#D1D5DB] object-contain"
                />
              ) : (
                <p className="py-16 text-sm text-[#6B7280]">Rendering preview…</p>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#4B5563]">
                Original artwork preserved separately · Final CorelDRAW (.cdr) prep performed by Kompass Pre-Press.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPreviewModalOpen(false);
                  handleAddApprovedToCart();
                }}
                className="rounded-xl bg-[#2E2B7A] px-5 py-2.5 text-xs font-bold text-white"
              >
                Approve &amp; Add to Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Google Drive Mutation Confirmation Modal */}
      <DriveConfirmModal
        open={Boolean(driveConfirm?.open)}
        title={driveConfirm?.title || ''}
        description={driveConfirm?.description || ''}
        confirmLabel={driveConfirm?.confirmLabel}
        busy={driveBusy}
        onCancel={() => setDriveConfirm(null)}
        onConfirm={async () => {
          if (!driveConfirm) return;
          setDriveBusy(true);
          try {
            await driveConfirm.action();
            setDriveConfirm(null);
          } catch (err) {
            setStatusBanner({
              type: 'err',
              text: err instanceof Error ? err.message : 'Google Drive action failed.',
            });
            setDriveConfirm(null);
          } finally {
            setDriveBusy(false);
          }
        }}
      />
    </div>
  );
};
