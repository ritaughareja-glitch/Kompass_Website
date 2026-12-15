import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, PackageSearch, Truck } from 'lucide-react';
import { api } from '../lib/api';

interface OrderTrackingPageProps {
  searchParams: URLSearchParams;
}

export const OrderTrackingPage: React.FC<OrderTrackingPageProps> = ({ searchParams }) => {
  const [orderIdInput, setOrderIdInput] = useState(searchParams.get('id') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ order: any; stages: string[] } | null>(null);

  const performLookup = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.trackOrder(trimmed);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const preset = searchParams.get('id');
    if (preset) {
      setOrderIdInput(preset);
      performLookup(preset);
    }
  }, [searchParams]);

  const activeStageIdx = result ? result.stages.indexOf(result.order.status) : -1;

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-[#D1D5DB] bg-white p-7 shadow-xs">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2E2B7A]">
          Real-Time Production &amp; Dispatch Status
        </p>
        <h1 className="mt-1 font-serif-display text-3xl font-bold text-[#111827]">
          Track Your Kompass Print or Zodiac Forms Order
        </h1>
        <p className="mt-1.5 text-sm text-[#4B5563]">
          Enter your order number (e.g. <span className="font-mono font-bold">#KP-4821</span> or{' '}
          <span className="font-mono font-bold">#ZF-3109</span>) to inspect live pre-press,
          production, quality check, and courier milestones.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            performLookup(orderIdInput);
          }}
          className="mt-5 flex flex-col gap-3 sm:flex-row"
        >
          <input
            required
            value={orderIdInput}
            onChange={(e) => setOrderIdInput(e.target.value)}
            placeholder="Enter Order Number (#KP-xxxx or #ZF-xxxx)"
            className="flex-1 rounded-xl border border-[#D1D5DB] bg-[#F7F8FA] px-4 py-3 font-mono text-sm uppercase focus:border-[#2E2B7A] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2E2B7A] px-6 py-3 text-sm font-bold text-white hover:bg-[#171165]"
          >
            <PackageSearch className="h-4 w-4" />
            {loading ? 'Looking up…' : 'Track Order'}
          </button>
        </form>

        {error && (
          <div className="mt-4 rounded-xl bg-[#FEE2E2] p-3.5 text-xs font-semibold text-[#7F1D1D]">
            {error}
          </div>
        )}
      </div>

      {result && (
        <div className="space-y-6 rounded-2xl border border-[#D1D5DB] bg-white p-7 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
            <div>
              <span className="font-mono text-2xl font-bold text-[#2E2B7A]">
                {result.order.orderNumber}
              </span>
              <p className="text-xs text-[#4B5563]">
                Division: <strong>{result.order.brandDivision}</strong> · Destination:{' '}
                {result.order.city}, {result.order.state}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-block rounded-lg bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#14532D]">
                {result.order.status}
              </span>
              {result.order.trackingNumber && (
                <p className="mt-1 flex items-center justify-end gap-1 font-mono text-xs text-[#4B5563]">
                  <Truck className="h-3.5 w-3.5 text-[#2E2B7A]" />
                  AWB: {result.order.trackingNumber}
                </p>
              )}
            </div>
          </div>

          {/* 10-Stage Production Workflow Stepper */}
          <div>
            <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-[#4B5563]">
              10-Stage Print &amp; Fulfillment Workflow
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {result.stages.map((stage, idx) => {
                const done = idx <= activeStageIdx;
                const current = idx === activeStageIdx;
                return (
                  <div
                    key={stage}
                    className={`rounded-xl border p-3 text-xs transition ${
                      current
                        ? 'border-[#2E2B7A] bg-[#ECEBFF] text-[#171165]'
                        : done
                          ? 'border-[#257A1E]/40 bg-[#DCFCE7]/60 text-[#14532D]'
                          : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#6B7280]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold">0{idx + 1}</span>
                      {done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#257A1E]" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 opacity-40" />
                      )}
                    </div>
                    <p className="mt-1.5 font-bold leading-snug">{stage}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Order Items & History */}
          <div className="grid grid-cols-1 gap-6 border-t border-[#E5E7EB] pt-5 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                Line Items ({result.order.itemCount})
              </h3>
              <div className="mt-2.5 space-y-2">
                {result.order.items.map((item: any, idx: number) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-xs"
                  >
                    <p className="font-bold text-[#111827]">{item.productName}</p>
                    <p className="text-[#4B5563]">
                      Qty: {item.quantity} · {item.brand} · {item.printingMethod}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                Audit Timeline
              </h3>
              <div className="mt-2.5 space-y-2">
                {(result.order.statusHistory || []).map((ev: any, idx: number) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-xs"
                  >
                    <div className="flex justify-between font-bold text-[#2E2B7A]">
                      <span>{ev.status}</span>
                      <span className="font-mono text-[10px] text-[#6B7280]">
                        {new Date(ev.at).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[#4B5563]">{ev.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
