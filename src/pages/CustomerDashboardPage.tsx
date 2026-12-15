import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  HardDrive,
  LogOut,
  Package,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../lib/api';
import { signOutUser } from '../lib/firebase';
import {
  deleteDriveFile,
  listDriveArtworkFiles,
  uploadBlobToDrive,
  type DriveFileItem,
} from '../lib/drive';
import { exportGstInvoicePdf } from '../lib/pdf-export';
import { DriveConfirmModal } from '../components/DriveConfirmModal';
import { UpiQrCard } from '../components/UpiQrCard';
import {
  formatINR,
  type ArtworkFile,
  type CustomDesign,
  type OrderRecord,
  type SiteSettingsMap,
  type UserProfile,
} from '../types';

export type CustomerSection = 'orders' | 'designs' | 'drive' | 'profile';

interface CustomerDashboardPageProps {
  activeSection: CustomerSection;
  navigate: (to: string) => void;
  user: UserProfile | null;
  settings?: SiteSettingsMap;
  onProfileUpdated: () => Promise<void>;
  onSignedOut: () => void;
}

export const CustomerDashboardPage: React.FC<CustomerDashboardPageProps> = ({
  activeSection,
  navigate,
  user,
  settings,
  onProfileUpdated,
  onSignedOut,
}) => {
  const tab = activeSection;
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [designs, setDesigns] = useState<CustomDesign[]>([]);
  const [artwork, setArtwork] = useState<ArtworkFile[]>([]);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveLoaded, setDriveLoaded] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    companyName: user?.companyName || '',
    gstin: user?.gstin || '',
    address: user?.address || '',
  });
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [openUpiOrderId, setOpenUpiOrderId] = useState<number | null>(null);
  const [utrInputs, setUtrInputs] = useState<Record<number, string>>({});
  const [submittingUtrId, setSubmittingUtrId] = useState<number | null>(null);

  const [driveConfirm, setDriveConfirm] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    action: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      name: user.name || '',
      phone: user.phone || '',
      companyName: user.companyName || '',
      gstin: user.gstin || '',
      address: user.address || '',
    });
    Promise.all([api.listMyOrders(), api.listDesigns(), api.listArtwork()])
      .then(([o, d, a]) => {
        setOrders(o.orders);
        setDesigns(d.designs);
        setArtwork(a.files);
      })
      .catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#D1D5DB] bg-white p-8 shadow-xs">
          <h1 className="font-serif-display text-2xl font-bold text-[#111827]">
            Customer Dashboard
          </h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            Sign in to view your saved customization proofs, GST invoices, order status, and Google
            Drive artwork vault.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login?next=/dashboard')}
            className="mt-5 rounded-xl bg-[#2E2B7A] px-6 py-3 text-sm font-bold text-white"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const loadDriveFiles = async () => {
    setDriveBusy(true);
    setNotice(null);
    try {
      const files = await listDriveArtworkFiles();
      setDriveFiles(files);
      setDriveLoaded(true);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to connect to Google Drive.',
      });
    } finally {
      setDriveBusy(false);
    }
  };

  const handleDriveFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDriveConfirm({
      open: true,
      title: 'Upload Artwork to Google Drive',
      description: `Confirm uploading "${file.name}" (${Math.round(file.size / 1024)} KB) to your Google Drive artwork library?`,
      confirmLabel: 'Upload to Google Drive',
      action: async () => {
        const uploaded = await uploadBlobToDrive(file, file.name, file.type || 'application/octet-stream');
        await api.registerDriveArtwork({
          originalFileName: uploaded.name,
          mimeType: uploaded.mimeType,
          fileSizeBytes: file.size,
          fileCategory: 'original_artwork',
          driveFileId: uploaded.id,
          driveWebViewLink: uploaded.webViewLink,
        });
        await loadDriveFiles();
        setNotice({ type: 'ok', text: `Uploaded "${uploaded.name}" to Google Drive.` });
      },
    });
    e.target.value = '';
  };

  const requestDeleteDriveFile = (f: DriveFileItem) => {
    setDriveConfirm({
      open: true,
      title: 'Delete File from Google Drive',
      description: `Are you sure you want to permanently remove "${f.name}" from your Google Drive account?`,
      confirmLabel: 'Delete from Drive',
      destructive: true,
      action: async () => {
        await deleteDriveFile(f.id);
        setDriveFiles((prev) => prev.filter((item) => item.id !== f.id));
        setNotice({ type: 'ok', text: `Deleted "${f.name}" from Google Drive.` });
      },
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await api.updateMe(profileForm);
      await onProfileUpdated();
      setNotice({ type: 'ok', text: 'Corporate billing & GST profile saved.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    onSignedOut();
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2E2B7A]">
            B2B Customer Workspace
          </p>
          <h1 className="font-serif-display text-3xl font-bold text-[#111827]">
            {user.companyName || user.name || user.email}
          </h1>
          <p className="text-xs text-[#4B5563]">
            {user.email} {user.gstin ? `· GSTIN: ${user.gstin}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#9B1C1C] px-4 py-2 text-xs font-bold text-white"
            >
              <ShieldCheck className="h-4 w-4" />
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/studio')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E2B7A] px-4 py-2 text-xs font-bold text-white"
          >
            <Sparkles className="h-4 w-4" />
            New Customization
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-xs font-bold text-[#111827] hover:border-[#9B1C1C] hover:text-[#9B1C1C]"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            notice.type === 'ok'
              ? 'border-[#257A1E]/30 bg-[#DCFCE7] text-[#14532D]'
              : 'border-[#9B1C1C]/30 bg-[#FEE2E2] text-[#7F1D1D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Separate Page Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-[#D1D5DB] pb-3">
        {[
          { id: 'orders', path: '/dashboard', label: `My Orders (${orders.length})`, icon: Package },
          { id: 'designs', path: '/dashboard/designs', label: `Saved Mockups (${designs.length})`, icon: Sparkles },
          { id: 'drive', path: '/dashboard/drive', label: 'Google Drive & Artwork Vault', icon: HardDrive },
          { id: 'profile', path: '/dashboard/profile', label: 'Company & GST Profile', icon: Building2 },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => navigate(t.path)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-[#2E2B7A] text-white'
                  : 'border border-[#D1D5DB] bg-white text-[#111827] hover:border-[#2E2B7A]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-[#D1D5DB] bg-white p-10 text-center text-sm text-[#4B5563]">
              No orders placed yet. Explore our catalog or customize a product to submit your first order.
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-[#D1D5DB] bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
                  <div>
                    <span className="font-mono text-base font-bold text-[#2E2B7A]">
                      {order.orderNumber}
                    </span>
                    <span className="ml-3 rounded bg-[#ECEBFF] px-2 py-0.5 text-[11px] font-bold text-[#171165]">
                      {order.status}
                    </span>
                    <span className="ml-2 text-xs text-[#6B7280]">
                      {new Date(order.createdAt).toLocaleDateString('en-IN')}
                    </span>
                    <span className="ml-2 rounded bg-[#FFEDD5] px-2 py-0.5 text-[10px] font-bold text-[#7C2D12]">
                      {order.paymentStatus}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-bold text-[#111827] tabular-nums">
                      {formatINR(order.totalPayable)}
                    </span>
                    {order.orderType !== 'quotation' && order.paymentStatus !== 'Confirmed / Paid' && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenUpiOrderId(openUpiOrderId === order.id ? null : order.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#257A1E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1E6318]"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        {openUpiOrderId === order.id ? 'Hide UPI QR' : 'Pay via UPI QR'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => exportGstInvoicePdf(order, settings)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-1.5 text-xs font-bold text-[#111827] hover:border-[#2E2B7A]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      GST Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/track-order?id=${encodeURIComponent(order.orderNumber)}`)
                      }
                      className="rounded-lg bg-[#ECEBFF] px-3 py-1.5 text-xs font-bold text-[#171165]"
                    >
                      Track
                    </button>
                  </div>
                </div>
                {openUpiOrderId === order.id && (() => {
                  const useZodiac =
                    order.brandDivision === 'Zodiac Forms' ||
                    order.paymentMethod.includes(settings?.payments?.zodiacUpiId || '7597333555@axl');
                  const upiId = useZodiac
                    ? settings?.payments?.zodiacUpiId || '7597333555@axl'
                    : settings?.payments?.kompassUpiId || '8560001177@ptaxis';
                  const payeeName = useZodiac
                    ? settings?.payments?.zodiacPayeeName || 'Zodiac Forms'
                    : settings?.payments?.kompassPayeeName || 'Kompass Print';
                  return (
                    <div className="mt-4 space-y-3">
                      <UpiQrCard
                        compact
                        brand={useZodiac ? 'Zodiac Forms' : 'Kompass Print'}
                        upiId={upiId}
                        payeeName={payeeName}
                        amount={order.totalPayable}
                        transactionNote={`Order ${order.orderNumber} - ${payeeName}`}
                      />
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const val = (utrInputs[order.id] ?? order.razorpayOrderId ?? '').trim();
                          if (!val) return;
                          setSubmittingUtrId(order.id);
                          setNotice(null);
                          try {
                            const res = await api.submitUpiReference(order.id, val);
                            setOrders((prev) =>
                              prev.map((o) => (o.id === order.id ? res.order : o)),
                            );
                            setNotice({
                              type: 'ok',
                              text: `UPI UTR ${val} saved for ${order.orderNumber}.`,
                            });
                          } catch (err) {
                            setNotice({
                              type: 'err',
                              text: err instanceof Error ? err.message : 'Unable to save UTR.',
                            });
                          } finally {
                            setSubmittingUtrId(null);
                          }
                        }}
                        className="flex flex-col gap-2 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 sm:flex-row"
                      >
                        <input
                          required
                          value={utrInputs[order.id] ?? order.razorpayOrderId ?? ''}
                          onChange={(e) =>
                            setUtrInputs((prev) => ({
                              ...prev,
                              [order.id]: e.target.value.toUpperCase(),
                            }))
                          }
                          placeholder="Enter 12-digit UPI UTR / Transaction ID"
                          className="flex-1 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-xs uppercase"
                        />
                        <button
                          type="submit"
                          disabled={submittingUtrId === order.id}
                          className="rounded-lg bg-[#2E2B7A] px-4 py-2 text-xs font-bold text-white hover:bg-[#171165] disabled:opacity-60"
                        >
                          {submittingUtrId === order.id ? 'Saving…' : 'Submit UPI UTR'}
                        </button>
                      </form>
                    </div>
                  );
                })()}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-xs"
                    >
                      <p className="font-bold text-[#111827]">{item.productName}</p>
                      <p className="text-[#4B5563]">
                        Qty {item.quantity} × {formatINR(item.unitPrice)} · {item.selectedColor}
                      </p>
                      {item.mockupApproved && (
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-[#257A1E]">
                          <CheckCircle2 className="h-3 w-3" /> Mockup Proof Approved
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: SAVED DESIGNS */}
      {tab === 'designs' && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {designs.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-[#D1D5DB] bg-white p-10 text-center text-sm text-[#4B5563]">
              No saved designs yet. Launch the Customization Studio to upload your logo and generate
              realistic proofs.
            </div>
          ) : (
            designs.map((d) => (
              <div
                key={d.id}
                className="overflow-hidden rounded-xl border border-[#D1D5DB] bg-white shadow-xs"
              >
                <div className="aspect-[4/3] bg-[#F1F3F6]">
                  {d.mockupDataUrl ? (
                    <img
                      src={d.mockupDataUrl}
                      alt={d.productName}
                      className="h-full w-full object-contain p-2"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-[#6B7280]">
                      Proof Preview
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#6B7280]">
                      Proof #{d.id}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        d.approvalStatus === 'approved'
                          ? 'bg-[#DCFCE7] text-[#14532D]'
                          : d.approvalStatus === 'changes_requested'
                            ? 'bg-[#FFEDD5] text-[#7C2D12]'
                            : 'bg-[#ECEBFF] text-[#171165]'
                      }`}
                    >
                      {d.approvalStatus.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="font-bold text-[#111827]">{d.productName}</h3>
                  <p className="text-xs text-[#4B5563]">
                    {d.selectedColor} · {d.selectedSize} · Qty {d.quantity}
                  </p>
                  {d.customText && (
                    <p className="truncate text-xs italic text-[#2E2B7A]">“{d.customText}”</p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: GOOGLE DRIVE & PRIVATE ARTWORK VAULT */}
      {tab === 'drive' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Private Server Vault */}
          <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs space-y-4">
            <h2 className="font-serif-display text-xl font-bold text-[#111827]">
              Private Kompass Artwork Vault ({artwork.length})
            </h2>
            <p className="text-xs text-[#4B5563]">
              Original customer logos and print-ready files archived privately on our server.
            </p>
            <div className="space-y-2">
              {artwork.length === 0 ? (
                <p className="rounded-lg bg-[#F7F8FA] p-4 text-xs text-[#6B7280]">
                  Upload artwork inside the Customization Studio to archive originals here.
                </p>
              ) : (
                artwork.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#111827]">{f.originalFileName}</p>
                      <p className="text-[11px] text-[#6B7280]">
                        {f.fileCategory} · {f.colorProfile}
                      </p>
                    </div>
                    {f.storageLocation === 'local_secure' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          const blob = await api.downloadArtworkBlob(f.id);
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = f.originalFileName;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="ml-3 shrink-0 rounded-md bg-white px-2.5 py-1 font-bold text-[#2E2B7A] border border-[#D1D5DB]"
                      >
                        Download
                      </button>
                    ) : f.driveWebViewLink ? (
                      <a
                        href={f.driveWebViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-3 shrink-0 inline-flex items-center gap-1 rounded-md bg-[#ECEBFF] px-2.5 py-1 font-bold text-[#171165]"
                      >
                        Drive <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Google Drive Live Browser */}
          <div className="rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif-display text-xl font-bold text-[#111827]">
                  Google Drive Artwork Integration
                </h2>
                <p className="text-xs text-[#4B5563]">
                  Sync logos, vector files, and approved mockups directly with your Google Drive.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={loadDriveFiles}
                  disabled={driveBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E2B7A] px-3.5 py-2 text-xs font-bold text-white"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${driveBusy ? 'animate-spin' : ''}`} />
                  {driveLoaded ? 'Refresh Drive' : 'Load My Drive Files'}
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2E2B7A] bg-[#ECEBFF] px-3.5 py-2 text-xs font-bold text-[#171165]">
                  <Upload className="h-3.5 w-3.5" />
                  Upload to Drive
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.svg,.pdf"
                    onChange={handleDriveFileSelected}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {driveLoaded ? (
              <div className="max-h-80 space-y-2 overflow-y-auto">
                {driveFiles.length === 0 ? (
                  <p className="rounded-lg bg-[#F7F8FA] p-4 text-xs text-[#6B7280]">
                    No PNG, JPG, SVG, or PDF artwork files found in your Google Drive.
                  </p>
                ) : (
                  driveFiles.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#111827]">{f.name}</p>
                        <p className="text-[11px] text-[#6B7280]">{f.mimeType}</p>
                      </div>
                      <div className="ml-3 flex shrink-0 items-center gap-2">
                        {f.webViewLink && (
                          <a
                            href={f.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded border border-[#D1D5DB] bg-white px-2 py-1 font-semibold text-[#2E2B7A]"
                          >
                            Open
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => requestDeleteDriveFile(f)}
                          className="rounded p-1 text-[#9B1C1C] hover:bg-[#FEE2E2]"
                          aria-label={`Delete ${f.name} from Google Drive`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#D1D5DB] bg-[#F7F8FA] p-8 text-center text-xs text-[#4B5563]">
                Click <strong>Load My Drive Files</strong> to view your PNG/JPG/SVG/PDF artwork stored
                in Google Drive.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PROFILE */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-2xl space-y-4 rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs"
        >
          <h2 className="font-serif-display text-xl font-bold text-[#111827]">
            Corporate GST &amp; Shipping Profile
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              placeholder="Contact Name"
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="Phone / WhatsApp"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="Company Name"
              value={profileForm.companyName}
              onChange={(e) => setProfileForm({ ...profileForm, companyName: e.target.value })}
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="GSTIN"
              value={profileForm.gstin}
              onChange={(e) =>
                setProfileForm({ ...profileForm, gstin: e.target.value.toUpperCase() })
              }
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 font-mono text-sm uppercase"
            />
            <textarea
              rows={3}
              placeholder="Default Delivery Address"
              value={profileForm.address}
              onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
              className="rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm sm:col-span-2"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#2E2B7A] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#171165]"
          >
            Save Billing Profile
          </button>
        </form>
      )}

      <DriveConfirmModal
        open={Boolean(driveConfirm?.open)}
        title={driveConfirm?.title || ''}
        description={driveConfirm?.description || ''}
        confirmLabel={driveConfirm?.confirmLabel}
        destructive={driveConfirm?.destructive}
        busy={driveBusy}
        onCancel={() => setDriveConfirm(null)}
        onConfirm={async () => {
          if (!driveConfirm) return;
          setDriveBusy(true);
          try {
            await driveConfirm.action();
            setDriveConfirm(null);
          } catch (err) {
            setNotice({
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
