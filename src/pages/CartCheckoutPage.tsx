import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileCheck2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { exportGstInvoicePdf } from '../lib/pdf-export';
import { UpiQrCard } from '../components/UpiQrCard';
import {
  formatINR,
  type CartItemWithDetails,
  type OrderRecord,
  type SiteSettingsMap,
  type UpiPaymentPayload,
  type UserProfile,
} from '../types';

interface CartCheckoutPageProps {
  mode: 'cart' | 'checkout';
  navigate: (to: string) => void;
  user: UserProfile | null;
  cartItems: CartItemWithDetails[];
  onCartUpdated: () => Promise<void>;
  settings?: SiteSettingsMap;
  initialCouponCode?: string;
}

export const CartCheckoutPage: React.FC<CartCheckoutPageProps> = ({
  mode,
  navigate,
  user,
  cartItems,
  onCartUpdated,
  settings,
  initialCouponCode,
}) => {
  const [couponInput, setCouponInput] = useState(initialCouponCode || '');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; description: string } | null>(null);
  const [couponErr, setCouponErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    companyName: user?.companyName || '',
    contactName: user?.name || '',
    contactEmail: user?.email || '',
    contactPhone: user?.phone || '',
    gstin: user?.gstin || '',
    deliveryAddress: user?.address || '',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400093',
    orderType: 'standard' as 'standard' | 'quotation',
    upiBrandAccount: 'Kompass Print' as 'Kompass Print' | 'Zodiac Forms',
    utrReference: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [confirmedUpi, setConfirmedUpi] = useState<UpiPaymentPayload | null>(null);
  const [postOrderUtr, setPostOrderUtr] = useState('');
  const [savingUtr, setSavingUtr] = useState(false);
  const [utrNotice, setUtrNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        companyName: prev.companyName || user.companyName || '',
        contactName: prev.contactName || user.name || '',
        contactEmail: prev.contactEmail || user.email || '',
        contactPhone: prev.contactPhone || user.phone || '',
        gstin: prev.gstin || user.gstin || '',
        deliveryAddress: prev.deliveryAddress || user.address || '',
      }));
    }
  }, [user]);

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.cartItem.unitPrice * item.cartItem.quantity,
    0,
  );
  const discountAmount = appliedCoupon?.discount ?? 0;
  const taxable = Math.max(0, subtotal - discountAmount);
  const gstAmount = Math.round(taxable * 0.18);
  const shippingAmount = taxable === 0 || taxable >= 15000 ? 0 : 450;
  const totalPayable = taxable + gstAmount + shippingAmount;

  const handleQtyChange = async (item: CartItemWithDetails, nextQty: number) => {
    const clamped = Math.max(item.product.moq, nextQty);
    await api.updateCartItem(item.cartItem.id, clamped);
    await onCartUpdated();
  };

  const handleRemove = async (id: number) => {
    await api.removeCartItem(id);
    await onCartUpdated();
  };

  const handleApplyCoupon = async (codeOverride?: string) => {
    setCouponErr(null);
    const codeToApply = (codeOverride ?? couponInput).trim();
    if (!codeToApply) return;
    try {
      const res = await api.validateCoupon(codeToApply, subtotal);
      setAppliedCoupon({
        code: res.coupon.code,
        discount: res.discount,
        description: res.coupon.description,
      });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponErr(err instanceof Error ? err.message : 'Invalid coupon.');
    }
  };

  useEffect(() => {
    if (initialCouponCode && subtotal > 0 && !appliedCoupon) {
      setCouponInput(initialCouponCode);
      handleApplyCoupon(initialCouponCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCouponCode, subtotal]);

  const hasZodiacItems = cartItems.some(
    (item) => item.product.brand === 'Zodiac Forms' || item.product.brand === 'Both',
  );
  const hasKompassItems = cartItems.some(
    (item) => item.product.brand === 'Kompass Print' || item.product.brand === 'Both',
  );
  const isPureZodiacCart = hasZodiacItems && !hasKompassItems;
  const isMixedBrandCart = hasZodiacItems && hasKompassItems;

  const activeUpiBrand: 'Kompass Print' | 'Zodiac Forms' = isPureZodiacCart
    ? 'Zodiac Forms'
    : isMixedBrandCart
      ? form.upiBrandAccount
      : 'Kompass Print';

  const kompassUpiId = settings?.payments?.kompassUpiId || '8560001177@ptaxis';
  const zodiacUpiId = settings?.payments?.zodiacUpiId || '7597333555@axl';
  const kompassPayeeName = settings?.payments?.kompassPayeeName || 'Kompass Print';
  const zodiacPayeeName = settings?.payments?.zodiacPayeeName || 'Zodiac Forms';

  const activeUpiId = activeUpiBrand === 'Zodiac Forms' ? zodiacUpiId : kompassUpiId;
  const activePayeeName = activeUpiBrand === 'Zodiac Forms' ? zodiacPayeeName : kompassPayeeName;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login?next=/checkout');
      return;
    }
    setSubmitting(true);
    setCheckoutError(null);
    try {
      const res = await api.placeOrder({
        ...form,
        paymentMethod: `UPI QR (${activeUpiId})`,
        upiBrandAccount: activeUpiBrand,
        utrReference: form.utrReference.trim(),
        couponCode: appliedCoupon?.code || '',
      });
      setConfirmedOrder(res.order);
      setConfirmedUpi(res.upiPayment);
      setPostOrderUtr(res.upiPayment?.utrReference || '');
      await onCartUpdated();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostOrderUtrSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmedOrder || !postOrderUtr.trim()) return;
    setSavingUtr(true);
    setUtrNotice(null);
    try {
      const res = await api.submitUpiReference(confirmedOrder.id, postOrderUtr.trim());
      setConfirmedOrder(res.order);
      setUtrNotice({
        type: 'ok',
        text: `UPI UTR ${postOrderUtr.trim()} recorded! Our accounts team will verify and confirm payment shortly.`,
      });
    } catch (err) {
      setUtrNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save UPI reference.',
      });
    } finally {
      setSavingUtr(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#D1D5DB] bg-white p-10 shadow-xs">
          <ShoppingBag className="mx-auto h-10 w-10 text-[#2E2B7A]" />
          <h1 className="mt-4 font-serif-display text-2xl font-bold text-[#111827]">
            Sign in to Access Your B2B Cart &amp; Checkout
          </h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            Your customized studio proofs, cart items, GSTIN billing profile, and order history are
            securely synced to your account.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login?next=/cart')}
            className="mt-6 rounded-xl bg-[#2E2B7A] px-6 py-3 text-sm font-bold text-white hover:bg-[#171165]"
          >
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-2xl border border-[#257A1E]/40 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3 text-[#257A1E]">
            <CheckCircle2 className="h-9 w-9 shrink-0" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider">
                {confirmedOrder.orderType === 'quotation'
                  ? 'Formal Quotation Request Confirmed'
                  : 'Order Successfully Confirmed'}
              </p>
              <h1 className="font-serif-display text-3xl font-bold text-[#111827]">
                Order {confirmedOrder.orderNumber}
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm text-[#4B5563]">
            Thank you, <span className="font-bold text-[#111827]">{confirmedOrder.companyName}</span>.
            Your order is logged under{' '}
            <span className="font-bold text-[#2E2B7A]">{confirmedOrder.status}</span> · Payment Status:{' '}
            <span className="font-bold text-[#C26100]">{confirmedOrder.paymentStatus}</span>.
          </p>

          {confirmedOrder.orderType !== 'quotation' && confirmedUpi && (
            <div className="mt-6 space-y-4">
              <UpiQrCard
                brand={confirmedUpi.brand}
                upiId={confirmedUpi.upiId}
                payeeName={confirmedUpi.payeeName}
                amount={confirmedUpi.amount}
                transactionNote={`Order ${confirmedOrder.orderNumber} - ${confirmedUpi.payeeName}`}
              />

              <form
                onSubmit={handlePostOrderUtrSubmit}
                className="rounded-xl border border-[#D1D5DB] bg-[#F7F8FA] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                    Confirm Your UPI Payment (UTR / Transaction ID)
                  </label>
                  {confirmedOrder.razorpayOrderId && (
                    <span className="rounded bg-[#DCFCE7] px-2 py-0.5 font-mono text-[11px] font-bold text-[#14532D]">
                      Recorded UTR: {confirmedOrder.razorpayOrderId}
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    required
                    value={postOrderUtr}
                    onChange={(e) => setPostOrderUtr(e.target.value.toUpperCase())}
                    placeholder="Enter 12-digit UPI UTR / Transaction Reference"
                    className="flex-1 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2.5 font-mono text-xs uppercase"
                  />
                  <button
                    type="submit"
                    disabled={savingUtr}
                    className="rounded-lg bg-[#257A1E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1E6318] disabled:opacity-60"
                  >
                    {savingUtr
                      ? 'Saving UTR…'
                      : confirmedOrder.razorpayOrderId
                        ? 'Update UTR Reference'
                        : 'Submit Paid UTR Reference'}
                  </button>
                </div>
                {utrNotice && (
                  <p
                    className={`text-xs font-semibold ${
                      utrNotice.type === 'ok' ? 'text-[#257A1E]' : 'text-[#9B1C1C]'
                    }`}
                  >
                    {utrNotice.text}
                  </p>
                )}
              </form>
            </div>
          )}

          <div className="mt-6 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 text-sm">
            <div className="flex justify-between py-1">
              <span className="text-[#4B5563]">Subtotal</span>
              <span className="font-mono font-bold tabular-nums">{formatINR(confirmedOrder.subtotal)}</span>
            </div>
            {confirmedOrder.discountAmount > 0 && (
              <div className="flex justify-between py-1 text-[#257A1E]">
                <span>Discount ({confirmedOrder.couponCode})</span>
                <span className="font-mono font-bold tabular-nums">
                  - {formatINR(confirmedOrder.discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between py-1">
              <span className="text-[#4B5563]">GST (18%)</span>
              <span className="font-mono font-bold tabular-nums">{formatINR(confirmedOrder.gstAmount)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-[#D1D5DB] pt-2 text-base font-bold text-[#2E2B7A]">
              <span>Total Payable</span>
              <span className="font-mono tabular-nums">{formatINR(confirmedOrder.totalPayable)}</span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => exportGstInvoicePdf(confirmedOrder, settings)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2E2B7A] px-5 py-3 text-sm font-bold text-white hover:bg-[#171165]"
            >
              <Download className="h-4 w-4" />
              Download GST Tax Invoice PDF
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(`/track-order?id=${encodeURIComponent(confirmedOrder.orderNumber)}`)
              }
              className="rounded-xl border border-[#2E2B7A] bg-[#ECEBFF] px-5 py-3 text-sm font-bold text-[#171165]"
            >
              Track Order Status
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="rounded-xl border border-[#D1D5DB] bg-white px-5 py-3 text-sm font-bold text-[#111827]"
            >
              Go to Customer Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          {mode === 'checkout' && (
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#2E2B7A] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Shopping Cart
            </button>
          )}
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2E2B7A]">
            {mode === 'cart' ? 'Step 1 of 2 · Review Procurement Cart' : 'Step 2 of 2 · Corporate GST Checkout'}
          </p>
          <h1 className="font-serif-display text-3xl font-bold text-[#111827]">
            {mode === 'cart' ? 'Shopping Cart' : 'B2B GST Checkout & Delivery'}
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {mode === 'cart'
              ? 'Review your customized mockups, adjust bulk quantities, and apply corporate promo codes before checkout.'
              : 'Enter your company GSTIN, shipping address, and preferred B2B payment or quotation mode.'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => navigate('/cart')}
            className={`rounded-lg px-3.5 py-2 ${
              mode === 'cart'
                ? 'bg-[#2E2B7A] text-white'
                : 'border border-[#D1D5DB] bg-white text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            1. Cart ({cartItems.length})
          </button>
          <ArrowRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
          <button
            type="button"
            disabled={cartItems.length === 0}
            onClick={() =>
              navigate(
                appliedCoupon
                  ? `/checkout?coupon=${encodeURIComponent(appliedCoupon.code)}`
                  : '/checkout',
              )
            }
            className={`rounded-lg px-3.5 py-2 disabled:opacity-50 ${
              mode === 'checkout'
                ? 'bg-[#2E2B7A] text-white'
                : 'border border-[#D1D5DB] bg-white text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            2. GST Checkout
          </button>
        </div>
      </div>

      {cartItems.length === 0 ? (
        <div className="rounded-2xl border border-[#D1D5DB] bg-white p-12 text-center shadow-xs">
          <ShoppingBag className="mx-auto h-10 w-10 text-[#6B7280]" />
          <h2 className="mt-3 font-serif-display text-xl font-bold text-[#111827]">
            Your B2B Procurement Cart is Empty
          </h2>
          <p className="mt-1 text-sm text-[#4B5563]">
            Browse our commercial printing, gifting, and signage lines or customize a product in our Live Studio.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="rounded-xl bg-[#2E2B7A] px-5 py-2.5 text-sm font-bold text-white"
            >
              Browse Catalog
            </button>
            <button
              type="button"
              onClick={() => navigate('/studio')}
              className="rounded-xl border border-[#2E2B7A] bg-[#ECEBFF] px-5 py-2.5 text-sm font-bold text-[#171165]"
            >
              Open Customization Studio
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Dedicated Cart Line Items OR Dedicated GST Checkout Form */}
          <div className="space-y-6 lg:col-span-7">
            {mode === 'cart' ? (
              <div className="space-y-3 rounded-2xl border border-[#D1D5DB] bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif-display text-lg font-bold text-[#111827]">
                    Order Line Items ({cartItems.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('/products')}
                    className="text-xs font-bold text-[#2E2B7A] hover:underline"
                  >
                    + Add More Products
                  </button>
                </div>
                {cartItems.map((row) => (
                  <div
                    key={row.cartItem.id}
                    className="flex flex-col gap-4 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 sm:flex-row sm:items-center"
                  >
                    <img
                      src={row.design?.mockupDataUrl || row.product.images[0]}
                      alt={row.product.name}
                      className="h-20 w-24 shrink-0 rounded-lg border border-[#D1D5DB] bg-white object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            row.product.brand === 'Zodiac Forms'
                              ? 'bg-[#FEE2E2] text-[#7F1D1D]'
                              : row.product.brand === 'Both'
                                ? 'bg-[#FFEDD5] text-[#7C2D12]'
                                : 'bg-[#ECEBFF] text-[#171165]'
                          }`}
                        >
                          {row.product.brand === 'Both' ? 'Kompass & Zodiac' : row.product.brand}
                        </span>
                        {row.design?.approvalStatus === 'approved' && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#14532D]">
                            <FileCheck2 className="h-3 w-3" />
                            Mockup Approved
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 font-bold text-[#111827]">{row.product.name}</h3>
                      <p className="text-xs text-[#4B5563]">
                        {row.cartItem.selectedColor} · {row.cartItem.selectedSize} ·{' '}
                        {row.cartItem.printingMethod}
                      </p>
                      <p className="mt-1 font-mono text-xs font-bold text-[#2E2B7A] tabular-nums">
                        {formatINR(row.cartItem.unitPrice)} / unit
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                      <div className="flex items-center rounded-lg border border-[#D1D5DB] bg-white">
                        <button
                          type="button"
                          onClick={() => handleQtyChange(row, row.cartItem.quantity - row.product.moq)}
                          className="p-1.5 text-[#4B5563] hover:text-[#111827]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 font-mono text-xs font-bold tabular-nums">
                          {row.cartItem.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQtyChange(row, row.cartItem.quantity + row.product.moq)}
                          className="p-1.5 text-[#4B5563] hover:text-[#111827]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-bold text-[#111827] tabular-nums">
                          {formatINR(row.cartItem.unitPrice * row.cartItem.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemove(row.cartItem.id)}
                          className="rounded-lg p-1.5 text-[#9B1C1C] hover:bg-[#FEE2E2]"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <form
                id="checkout-form"
                onSubmit={handlePlaceOrder}
                className="space-y-4 rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs"
              >
                <h2 className="font-serif-display text-lg font-bold text-[#111827]">
                  Corporate Delivery &amp; GST Billing Details
                </h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Company / Organization Name *
                    </label>
                    <input
                      required
                      placeholder="e.g. Acme Industrial Corp"
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      GSTIN (Optional for B2B Input Credit)
                    </label>
                    <input
                      placeholder="27AABCU9603R1ZM"
                      value={form.gstin}
                      onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 font-mono text-sm uppercase"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Contact Person Name *
                    </label>
                    <input
                      required
                      placeholder="Full name"
                      value={form.contactName}
                      onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Phone / WhatsApp *
                    </label>
                    <input
                      required
                      placeholder="+91 98200 12345"
                      value={form.contactPhone}
                      onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Billing Email *
                    </label>
                    <input
                      required
                      type="email"
                      placeholder="accounts@company.com"
                      value={form.contactEmail}
                      onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Full Street / Office Delivery Address *
                    </label>
                    <textarea
                      required
                      rows={2}
                      placeholder="Building, floor, street, landmark"
                      value={form.deliveryAddress}
                      onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">City *</label>
                    <input
                      required
                      placeholder="City"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#374151]">State *</label>
                      <input
                        required
                        placeholder="State"
                        value={form.state}
                        onChange={(e) => setForm({ ...form, state: e.target.value })}
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#374151]">PIN Code *</label>
                      <input
                        required
                        placeholder="400093"
                        value={form.pincode}
                        onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 font-mono text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Order Type & Direct UPI QR Payment */}
                <div className="space-y-4 border-t border-[#E5E7EB] pt-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                        Submission Mode
                      </label>
                      <select
                        value={form.orderType}
                        onChange={(e) => setForm({ ...form, orderType: e.target.value as any })}
                        className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3 py-2.5 text-sm font-semibold"
                      >
                        <option value="standard">Confirm Order &amp; Pay via UPI QR</option>
                        <option value="quotation">Submit as Formal Quotation Request</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                        Payment Method
                      </label>
                      <div className="flex h-[42px] items-center justify-between rounded-lg border border-[#2E2B7A]/30 bg-[#ECEBFF]/60 px-3.5 text-xs font-bold text-[#171165]">
                        <span>Direct UPI QR Payment Only</span>
                        <span className="font-mono text-[11px]">{activeUpiId}</span>
                      </div>
                    </div>
                  </div>

                  {form.orderType === 'standard' && (
                    <div className="space-y-4">
                      {isMixedBrandCart && (
                        <div className="rounded-xl border border-[#D1D5DB] bg-[#F7F8FA] p-3.5">
                          <label className="mb-2 block text-xs font-bold text-[#111827]">
                            Your cart includes both brands — select UPI account to pay:
                          </label>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({ ...prev, upiBrandAccount: 'Kompass Print' }))
                              }
                              className={`rounded-lg border-2 px-3 py-2 text-left text-xs transition ${
                                activeUpiBrand === 'Kompass Print'
                                  ? 'border-[#2E2B7A] bg-[#2E2B7A] text-white'
                                  : 'border-[#D1D5DB] bg-white text-[#111827]'
                              }`}
                            >
                              <p className="font-bold">{kompassPayeeName}</p>
                              <p className="font-mono text-[11px] opacity-90">{kompassUpiId}</p>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({ ...prev, upiBrandAccount: 'Zodiac Forms' }))
                              }
                              className={`rounded-lg border-2 px-3 py-2 text-left text-xs transition ${
                                activeUpiBrand === 'Zodiac Forms'
                                  ? 'border-[#9B1C1C] bg-[#9B1C1C] text-white'
                                  : 'border-[#D1D5DB] bg-white text-[#111827]'
                              }`}
                            >
                              <p className="font-bold">{zodiacPayeeName}</p>
                              <p className="font-mono text-[11px] opacity-90">{zodiacUpiId}</p>
                            </button>
                          </div>
                        </div>
                      )}

                      <UpiQrCard
                        brand={activeUpiBrand}
                        upiId={activeUpiId}
                        payeeName={activePayeeName}
                        amount={totalPayable}
                        transactionNote={`${activePayeeName} Order - ${form.companyName || user.email}`}
                      />

                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#374151]">
                          UPI UTR / Transaction Reference Number (Optional now — can also submit after confirming)
                        </label>
                        <input
                          value={form.utrReference}
                          onChange={(e) =>
                            setForm({ ...form, utrReference: e.target.value.toUpperCase() })
                          }
                          placeholder="e.g. 434912345678 (12-digit UPI UTR after scanning)"
                          className="w-full rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] px-3.5 py-2.5 font-mono text-sm uppercase"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* Right: Order Summary & Coupons */}
          <div className="lg:col-span-5">
            <div className="sticky top-28 space-y-5 rounded-2xl border border-[#D1D5DB] bg-white p-6 shadow-xs">
              <h2 className="font-serif-display text-xl font-bold text-[#111827]">
                B2B Tax &amp; Order Summary
              </h2>

              {mode === 'checkout' && (
                <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3">
                  {cartItems.map((row) => (
                    <div key={row.cartItem.id} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#111827]">{row.product.name}</p>
                        <p className="text-[11px] text-[#6B7280]">
                          Qty {row.cartItem.quantity} · {row.cartItem.selectedColor}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono font-bold text-[#111827] tabular-nums">
                        {formatINR(row.cartItem.unitPrice * row.cartItem.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Coupon Box */}
              <div className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#111827]">
                  <Tag className="h-3.5 w-3.5 text-[#C26100]" />
                  Corporate Promo Code
                </label>
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="KOMPASS10, ZODIAC500, BULK15"
                    className="flex-1 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-xs uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCoupon()}
                    className="rounded-lg bg-[#2E2B7A] px-4 py-2 text-xs font-bold text-white hover:bg-[#171165]"
                  >
                    Apply
                  </button>
                </div>
                {appliedCoupon && (
                  <p className="text-xs font-semibold text-[#257A1E]">
                    ✓ {appliedCoupon.code} applied ({appliedCoupon.description})
                  </p>
                )}
                {couponErr && <p className="text-xs font-semibold text-[#9B1C1C]">{couponErr}</p>}
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">Subtotal</span>
                  <span className="font-mono font-semibold tabular-nums">{formatINR(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#257A1E]">
                    <span>Promo Discount</span>
                    <span className="font-mono font-semibold tabular-nums">
                      - {formatINR(discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">GST (18% — CGST 9% + SGST 9%)</span>
                  <span className="font-mono font-semibold tabular-nums">{formatINR(gstAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">Pan-India Shipping</span>
                  <span className="font-mono font-semibold text-[#257A1E] tabular-nums">
                    {shippingAmount === 0 ? 'FREE' : formatINR(shippingAmount)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#D1D5DB] pt-3 text-lg font-bold text-[#2E2B7A]">
                  <span>Total Payable</span>
                  <span className="font-mono tabular-nums">{formatINR(totalPayable)}</span>
                </div>
              </div>

              {checkoutError && (
                <div className="rounded-lg bg-[#FEE2E2] p-3 text-xs font-semibold text-[#7F1D1D]">
                  {checkoutError}
                </div>
              )}

              {mode === 'cart' ? (
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      appliedCoupon
                        ? `/checkout?coupon=${encodeURIComponent(appliedCoupon.code)}`
                        : '/checkout',
                    )
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2E2B7A] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#171165]"
                >
                  Proceed to GST Checkout
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#2E2B7A] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#171165] disabled:opacity-60"
                >
                  {submitting
                    ? 'Processing Order…'
                    : form.orderType === 'quotation'
                      ? 'Submit Formal Quotation Request'
                      : `Confirm Order · ${formatINR(totalPayable)}`}
                </button>
              )}

              <div className="flex items-center justify-center gap-2 text-xs text-[#6B7280]">
                <ShieldCheck className="h-4 w-4 text-[#257A1E]" />
                GST Tax Invoice PDF generated immediately upon confirmation
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
