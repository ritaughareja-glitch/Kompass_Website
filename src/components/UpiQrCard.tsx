import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, Smartphone } from 'lucide-react';
import { formatINR } from '../types';

interface UpiQrCardProps {
  brand: 'Kompass Print' | 'Zodiac Forms';
  upiId: string;
  payeeName: string;
  amount: number;
  transactionNote: string;
  compact?: boolean;
}

const SAFE_UPI_ID_RE = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,64}$/;

export function buildSafeUpiUri(opts: {
  upiId: string;
  payeeName: string;
  amount: number;
  transactionNote: string;
}): string {
  const cleanId = SAFE_UPI_ID_RE.test(opts.upiId.trim()) ? opts.upiId.trim() : '8560001177@ptaxis';
  const params = new URLSearchParams({
    pa: cleanId,
    pn: opts.payeeName.trim() || 'Kompass Print',
    am: Math.max(1, opts.amount).toFixed(2),
    cu: 'INR',
    tn: opts.transactionNote.trim().slice(0, 60),
  });
  return `upi://pay?${params.toString()}`;
}

export const UpiQrCard: React.FC<UpiQrCardProps> = ({
  brand,
  upiId,
  payeeName,
  amount,
  transactionNote,
  compact = false,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const isZodiac = brand === 'Zodiac Forms';
  const upiUri = buildSafeUpiUri({ upiId, payeeName, amount, transactionNote });

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(upiUri, {
      width: compact ? 220 : 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: isZodiac ? '#7F1D1D' : '#171165',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [upiUri, compact, isZodiac]);

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${brand.toLowerCase().replace(/\s+/g, '-')}-upi-qr-${Math.round(amount)}.png`;
    link.click();
  };

  return (
    <div
      className={`rounded-2xl border-2 bg-white shadow-xs ${
        isZodiac ? 'border-[#9B1C1C]/35' : 'border-[#2E2B7A]/35'
      } ${compact ? 'p-4' : 'p-5'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg text-white ${
              isZodiac ? 'bg-[#9B1C1C]' : 'bg-[#2E2B7A]'
            }`}
          >
            <QrCode className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
              Direct UPI QR Payment
            </p>
            <h3 className="font-serif-display text-base font-bold text-[#111827]">
              {payeeName}
            </h3>
          </div>
        </div>
        <span
          className={`rounded-md px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
            isZodiac ? 'bg-[#FEE2E2] text-[#7F1D1D]' : 'bg-[#ECEBFF] text-[#171165]'
          }`}
        >
          {formatINR(amount)}
        </span>
      </div>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="flex shrink-0 flex-col items-center rounded-xl border border-[#D1D5DB] bg-white p-2.5 shadow-xs">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`UPI QR code for ${payeeName} (${upiId})`}
              className={compact ? 'h-40 w-40' : 'h-48 w-48'}
            />
          ) : (
            <div
              className={`flex items-center justify-center bg-[#F7F8FA] text-xs text-[#6B7280] ${
                compact ? 'h-40 w-40' : 'h-48 w-48'
              }`}
            >
              Generating QR…
            </div>
          )}
          <span className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-[#4B5563]">
            GPay · PhonePe · Paytm · BHIM
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-3 text-xs">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 space-y-1.5">
            <p className="text-[11px] font-semibold text-[#6B7280]">Verified UPI ID</p>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-mono text-sm font-bold text-[#111827]">{upiId}</span>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11px] font-bold text-[#2E2B7A] hover:border-[#2E2B7A]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#257A1E]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-[11px] text-[#4B5563]">
              Amount pre-filled: <strong className="font-mono text-[#111827]">{formatINR(amount)}</strong> ·
              Payee: <strong>{payeeName}</strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={upiUri}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-white transition ${
                isZodiac ? 'bg-[#9B1C1C] hover:bg-[#7F1D1D]' : 'bg-[#2E2B7A] hover:bg-[#171165]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Open UPI App to Pay
            </a>
            <button
              type="button"
              onClick={handleDownloadQr}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-bold text-[#111827] hover:border-[#2E2B7A] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Save QR PNG
            </button>
          </div>

          <p className="text-[11px] leading-relaxed text-[#6B7280]">
            Scan this QR code from any UPI app on your phone. After payment, enter your 12-digit
            UPI UTR / Transaction Reference below so our accounts team can verify and release production immediately.
          </p>
        </div>
      </div>
    </div>
  );
};
