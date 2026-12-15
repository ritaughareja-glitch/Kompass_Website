import React from 'react';
import { HardDrive, ShieldAlert, X } from 'lucide-react';

interface DriveConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DriveConfirmModal: React.FC<DriveConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm Google Drive Action',
  destructive = false,
  busy = false,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-[#D1D5DB] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                destructive ? 'bg-[#FEE2E2] text-[#9B1C1C]' : 'bg-[#ECEBFF] text-[#2E2B7A]'
              }`}
            >
              {destructive ? <ShieldAlert className="h-5 w-5" /> : <HardDrive className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="font-serif-display text-lg font-bold text-[#111827]">{title}</h3>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                Google Drive Permission Confirmation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F1F3F6]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#4B5563]">{description}</p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-semibold text-[#111827] hover:bg-[#F7F8FA]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-60 ${
              destructive
                ? 'bg-[#9B1C1C] hover:bg-[#7F1D1D]'
                : 'bg-[#2E2B7A] hover:bg-[#171165]'
            }`}
          >
            {busy ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
