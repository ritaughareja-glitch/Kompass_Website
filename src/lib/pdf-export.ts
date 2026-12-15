import { jsPDF } from 'jspdf';
import type { OrderRecord, SiteSettingsMap } from '../types';

export function exportPrintReadyProofPdf(opts: {
  productName: string;
  sku: string;
  brand: string;
  selectedColor: string;
  selectedSize: string;
  quantity: number;
  printingMethod: string;
  printAreaMm: string;
  customText: string;
  bleedMm: number;
  safeAreaMm: number;
  approvalStatus: string;
  mockupDataUrl: string | null;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Brand Header Band
  doc.setFillColor(46, 43, 122);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('KOMPASS PRINT & ZODIAC FORMS', 14, 12);
  doc.setFontSize(9);
  doc.text('PRINT-READY PRODUCTION PROOF SHEET  ·  www.kompassprint.com', 14, 19);

  // Proof Metadata
  doc.setTextColor(17, 24, 39);
  doc.setFontSize(13);
  doc.text(opts.productName, 14, 38);
  doc.setFontSize(9.5);
  doc.setTextColor(75, 85, 99);
  doc.text(`SKU: ${opts.sku}   |   Division: ${opts.brand}   |   Status: ${opts.approvalStatus.toUpperCase()}`, 14, 44);

  // Specs Table Box
  doc.setDrawColor(209, 213, 219);
  doc.setFillColor(247, 248, 250);
  doc.roundedRect(14, 50, 182, 34, 2, 2, 'FD');

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(9);
  doc.text(`Colour Variant: ${opts.selectedColor}`, 18, 58);
  doc.text(`Size / Format: ${opts.selectedSize}`, 110, 58);
  doc.text(`Quantity: ${opts.quantity.toLocaleString('en-IN')} units`, 18, 66);
  doc.text(`Printing Method: ${opts.printingMethod}`, 110, 66);
  doc.text(`Print Area: ${opts.printAreaMm}`, 18, 74);
  doc.text(`Bleed / Safe Margin: ${opts.bleedMm}mm Bleed · ${opts.safeAreaMm}mm Safe`, 110, 74);
  if (opts.customText) {
    doc.text(`Custom Text Imprint: "${opts.customText}"`, 18, 81);
  }

  // Mockup Preview Frame
  doc.setDrawColor(240, 140, 26);
  doc.setLineDashPattern([2, 2], 0);
  doc.rect(25, 92, 160, 125);
  doc.setLineDashPattern([], 0);

  if (opts.mockupDataUrl && opts.mockupDataUrl.startsWith('data:image/')) {
    try {
      doc.addImage(opts.mockupDataUrl, 'PNG', 30, 97, 150, 115);
    } catch {
      doc.text('Mockup preview embedded in studio session.', 60, 150);
    }
  } else {
    doc.text('Mockup proof generated in Kompass Print Studio.', 60, 150);
  }

  // Pre-Press Footer Checklist
  doc.setTextColor(75, 85, 99);
  doc.setFontSize(8.5);
  doc.text('PRE-PRESS PRODUCTION NOTES:', 14, 232);
  doc.text('• Original uploaded customer vector/high-resolution artwork is preserved separately from this proof.', 14, 238);
  doc.text('• Final CMYK color matching and CorelDRAW (.cdr) production master prep handled by Kompass Pre-Press.', 14, 244);
  doc.text(`• Proof generated on ${new Date().toLocaleString('en-IN')} IST`, 14, 250);

  doc.save(`${opts.sku}-print-proof.pdf`);
}

export function exportProofSvg(opts: {
  productName: string;
  sku: string;
  selectedColorHex: string;
  customText: string;
  textColor: string;
  fontFamily: string;
  logoDataUrl: string | null;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}) {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cx = 400 + opts.x;
  const cy = 300 + opts.y;
  const imgSize = Math.round(140 * (opts.scale / 100));

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <rect width="800" height="600" fill="#F7F8FA" />
  <rect x="60" y="50" width="680" height="500" rx="18" fill="${esc(opts.selectedColorHex)}" stroke="#D1D5DB" stroke-width="2" />
  <rect x="110" y="95" width="580" height="410" rx="8" fill="none" stroke="#F08C1A" stroke-width="2" stroke-dasharray="8 6" />
  <g transform="translate(${cx}, ${cy}) rotate(${opts.rotation})">
    ${
      opts.logoDataUrl
        ? `<image href="${esc(opts.logoDataUrl)}" x="${-imgSize / 2}" y="${-imgSize / 2 - 20}" width="${imgSize}" height="${imgSize}" preserveAspectRatio="xMidYMid meet" />`
        : ''
    }
    ${
      opts.customText
        ? `<text x="0" y="${opts.logoDataUrl ? imgSize / 2 + 12 : 10}" text-anchor="middle" fill="${esc(opts.textColor)}" font-family="${esc(opts.fontFamily)}, sans-serif" font-size="28" font-weight="700">${esc(opts.customText)}</text>`
        : ''
    }
  </g>
  <text x="60" y="582" fill="#4B5563" font-family="sans-serif" font-size="12">Kompass Print &amp; Zodiac Forms · ${esc(opts.productName)} (${esc(opts.sku)}) · Print-Ready Vector Guide</text>
</svg>`;

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${opts.sku}-vector-layout.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportGstInvoicePdf(order: OrderRecord, settings?: SiteSettingsMap) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const seller = settings?.contact;

  doc.setFillColor(46, 43, 122);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(seller?.businessName || 'KOMPASS PRINT & ZODIAC FORMS', 14, 12);
  doc.setFontSize(8.5);
  doc.text(
    `TAX INVOICE / PROFORMA  ·  GSTIN: ${seller?.gstin || '27AABCK8842R1Z9'}  ·  www.kompassprint.com`,
    14,
    19,
  );
  doc.text(seller?.address || 'Plot 42, MIDC Central Road, Andheri East, Mumbai 400093', 14, 24);

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(11);
  doc.text(`Order / Invoice Ref: ${order.orderNumber}`, 14, 38);
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);
  doc.text(`Date: ${new Date(order.createdAt).toLocaleDateString('en-IN')}`, 14, 44);
  doc.text(`Division: ${order.brandDivision}  |  Type: ${order.orderType.toUpperCase()}`, 14, 49);
  doc.text(`Status: ${order.status}  |  Payment: ${order.paymentMethod} (${order.paymentStatus})`, 14, 54);

  // Bill To Box
  doc.setDrawColor(209, 213, 219);
  doc.setFillColor(247, 248, 250);
  doc.roundedRect(14, 60, 182, 28, 2, 2, 'FD');
  doc.setTextColor(17, 24, 39);
  doc.setFontSize(9.5);
  doc.text(`Bill & Ship To: ${order.companyName}`, 18, 67);
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  doc.text(`Attn: ${order.contactName}  |  ${order.contactPhone}  |  ${order.contactEmail}`, 18, 73);
  doc.text(`${order.deliveryAddress}, ${order.city}, ${order.state} - ${order.pincode}`, 18, 79);
  doc.text(`Buyer GSTIN: ${order.gstin || 'Not Provided (B2C / Unregistered)'}`, 18, 85);

  // Table Header
  let y = 96;
  doc.setFillColor(236, 235, 255);
  doc.rect(14, y, 182, 8, 'F');
  doc.setTextColor(23, 17, 101);
  doc.setFontSize(8.5);
  doc.text('Product & Spec', 16, y + 5.5);
  doc.text('Brand', 96, y + 5.5);
  doc.text('Qty', 128, y + 5.5);
  doc.text('Rate (INR)', 145, y + 5.5);
  doc.text('Amount (INR)', 170, y + 5.5);

  y += 12;
  doc.setTextColor(17, 24, 39);
  for (const item of order.items) {
    doc.text(item.productName.slice(0, 42), 16, y);
    doc.setFontSize(7.5);
    doc.setTextColor(75, 85, 99);
    doc.text(`${item.selectedColor} · ${item.selectedSize} · ${item.printingMethod}`.slice(0, 56), 16, y + 4);
    doc.setFontSize(8.5);
    doc.setTextColor(17, 24, 39);
    doc.text(item.brand, 96, y);
    doc.text(String(item.quantity), 128, y);
    doc.text(item.unitPrice.toLocaleString('en-IN'), 145, y);
    doc.text(item.lineTotal.toLocaleString('en-IN'), 170, y);
    y += 11;
    if (y > 240) break;
  }

  // Totals Box
  y += 6;
  doc.setDrawColor(209, 213, 219);
  doc.line(115, y, 196, y);
  y += 6;
  doc.text('Subtotal:', 120, y);
  doc.text(`INR ${order.subtotal.toLocaleString('en-IN')}`, 165, y);
  if (order.discountAmount > 0) {
    y += 6;
    doc.text(`Discount (${order.couponCode || 'Promo'}):`, 120, y);
    doc.text(`- INR ${order.discountAmount.toLocaleString('en-IN')}`, 165, y);
  }
  y += 6;
  doc.text('GST (18% - CGST 9% + SGST 9%):', 120, y);
  doc.text(`INR ${order.gstAmount.toLocaleString('en-IN')}`, 165, y);
  y += 6;
  doc.text('Shipping & Freight:', 120, y);
  doc.text(order.shippingAmount === 0 ? 'FREE' : `INR ${order.shippingAmount.toLocaleString('en-IN')}`, 165, y);
  y += 8;
  doc.setFontSize(10.5);
  doc.setTextColor(46, 43, 122);
  doc.text('TOTAL PAYABLE:', 120, y);
  doc.text(`INR ${order.totalPayable.toLocaleString('en-IN')}`, 165, y);

  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text('Computer-generated GST Tax Invoice / B2B Order Confirmation · Subject to Mumbai Jurisdiction.', 14, 282);

  doc.save(`Invoice-${order.orderNumber.replace('#', '')}.pdf`);
}
