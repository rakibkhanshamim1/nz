"use client";

import { useEffect } from "react";
import { orderBreakdown, type OrderDiscountSource } from "@/db/orderBreakdown";

interface InvoiceItem {
  name: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

interface InvoiceData {
  orderNumber: string;
  status: string;
  createdAt: string;
  customer: { name: string; phone: string; email: string; address: string; upazila: string; district: string; division: string };
  items: InvoiceItem[];
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  /** Offer / coupon split of the discount */
  breakdown: OrderDiscountSource;
  totalAmount: number;
  payment: { method: string; gateway: string; transactionId: string };
  delivery: { area: string; courier: string; trackingNumber: string };
  store: { name: string; email: string; phone: string; address: string; website: string };
}

function fmt(n: number) {
  return "৳ " + Math.round(n).toLocaleString("en-US", { minimumFractionDigits: 2 });
}

// Fixed time zone so the server and the browser render the same text (otherwise React hydration fails)
const TZ = "Asia/Dhaka";

function fmtDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: TZ }) +
    " • " + d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
}

function paymentLabel(p: { method: string; gateway: string }) {
  if (p.gateway) return p.gateway;
  if (p.method === "cod") return "Cash on Delivery (COD)";
  return p.method;
}

// Rendered with dangerouslySetInnerHTML: as plain <style> text React escapes ' and > on the server
// but not in the browser, which causes a hydration mismatch.
const INVOICE_CSS = `
        * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        /* !important: the site's body classes (bg-bg text-ink) follow the dark theme and would otherwise win */
        html, body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f5f5f5 !important; color: #111 !important; color-scheme: light; }
        .page { background: #fff; color: #111; width: 210mm; min-height: 297mm; margin: 0 auto; padding: 10mm 12mm; }
        .no-print { position: fixed; bottom: 24px; right: 24px; z-index: 100; display: flex; gap: 10px; }
        .btn-print { background: #111; color: #fff; border: none; padding: 12px 24px; border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap-6px; gap: 8px; }
        .btn-close { background: #fff; color: #111; border: 1px solid #ddd; padding: 12px 20px; border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer; }
        @media print {
          html, body { background: #fff !important; }
          .no-print { display: none !important; }
          .page { width: 100%; min-height: 0; }
          .page { margin: 0; padding: 8mm 10mm; box-shadow: none; }
          @page { size: A4; margin: 0; }
        }
        /* Header */
        .header { display: flex; align-items: flex-start; justify-content: space-between; padding-bottom: 8px; border-bottom: 2px solid #111; margin-bottom: 10px; }
        .brand-block { display: flex; align-items: center; gap: 12px; }
        /* Mirrors the site header logo: soft tile + Bricolage wordmark + tracked subtitle */
        .nz-logo { width: 48px; height: 48px; background: #f5f3f2; border-radius: 12px; display: grid; place-items: center; color: #111; font-family: var(--font-bricolage), "Bricolage Grotesque", sans-serif; font-weight: 800; font-size: 18px; flex-shrink: 0; }
        .brand-name { font-family: var(--font-bricolage), "Bricolage Grotesque", sans-serif; font-size: 24px; font-weight: 800; letter-spacing: -0.02em; line-height: 1; }
        .brand-sub { font-size: 11px; letter-spacing: .28em; color: #737373; margin-top: 6px; line-height: 1; }
        /* Invoice title */
        .title-row { display: flex; align-items: flex-end; justify-content: space-between; margin: 10px 0 10px; }
        .invoice-title { font-size: 38px; font-weight: 900; letter-spacing: -1px; }
        .invoice-thanks { font-size: 13px; color: #444; margin-top: 2px; }
        .meta-box { border: 1px solid #ddd; border-radius: 10px; padding: 10px 14px; min-width: 220px; }
        .meta-row { display: flex; align-items: center; gap: 10px; }
        .meta-row + .meta-row { margin-top: 8px; padding-top: 8px; border-top: 1px solid #eee; }
        .meta-icon { width: 28px; height: 28px; border-radius: 6px; background: #f0f0f0; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .meta-label { font-size: 10px; color: #777; }
        .meta-value { font-size: 13px; font-weight: 700; }
        /* Info cards row */
        .info-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
        .info-card { border: 1px solid #ddd; border-radius: 10px; padding: 12px 14px; }
        .info-card-title { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 800; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 8px; }
        .info-icon { width: 26px; height: 26px; background: #111; border-radius: 6px; display: flex; align-items: center; justify-content: center; }
        .info-row-item { display: flex; gap: 8px; font-size: 12px; margin-bottom: 6px; }
        .info-row-item:last-child { margin-bottom: 0; }
        .info-key { color: #777; min-width: 100px; flex-shrink: 0; }
        .info-val { font-weight: 600; color: #111; }
        /* Table */
        table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
        thead tr { background: #111; color: #fff; }
        thead th { padding: 9px 10px; text-align: left; font-size: 12px; font-weight: 700; }
        thead th:last-child, thead th:nth-child(3), thead th:nth-child(4) { text-align: right; }
        tbody tr { border-bottom: 1px solid #eee; }
        tbody tr:last-child { border-bottom: none; }
        tbody td { padding: 10px 10px; font-size: 12px; vertical-align: middle; }
        tbody td:last-child, tbody td:nth-child(3), tbody td:nth-child(4) { text-align: right; }
        .product-name { font-weight: 700; display: block; }
        .product-meta { font-size: 10px; color: #777; }
        /* Totals */
        .totals { display: flex; justify-content: flex-end; margin-bottom: 10px; }
        .totals-table { width: 260px; }
        .totals-row { display: flex; justify-content: space-between; font-size: 12.5px; padding: 4px 0; color: #444; }
        .totals-row.discount-row { color: #15803d; }
        .totals-row > span:first-child { min-width: 0; padding-right: 10px; }
        .totals-row > span:last-child { white-space: nowrap; }
        .offer-note { display: block; font-size: 10px; color: #15803d; }
        .was { color: #999; margin-right: 4px; }
        .totals-row.total { background: #111; color: #fff; padding: 8px 10px; border-radius: 8px; margin-top: 4px; font-size: 14px; font-weight: 800; }
        /* Footer cards */
        .footer-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
        .footer-card { border: 1px solid #ddd; border-radius: 10px; padding: 12px 14px; }
        .confirmed-icon { width: 32px; height: 32px; background: #111; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 16px; margin-bottom: 8px; }
        .confirmed-title { font-size: 15px; font-weight: 800; margin-bottom: 4px; }
        .confirmed-body { font-size: 11.5px; color: #555; line-height: 1.5; margin-bottom: 10px; }
        .perks { display: flex; gap: 14px; margin-top: 8px; }
        .perk { display: flex; align-items: center; gap-6px; gap: 5px; font-size: 10px; font-weight: 600; }
        .help-title { font-size: 15px; font-weight: 800; margin-bottom: 2px; }
        .help-sub { font-size: 11px; color: #555; margin-bottom: 10px; }
        .help-line { display: flex; align-items: center; gap: 8px; font-size: 11.5px; margin-bottom: 6px; }
        .help-line svg { flex-shrink: 0; }
        .help-right { display: flex; flex-direction: column; align-items: center; gap: 6px; }
        .qr-box { width: 70px; height: 70px; border: 1px solid #ddd; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
        .qr-label { font-size: 9px; color: #777; }
        .help-content { display: flex; gap: 12px; align-items: flex-start; }
        .help-lines { flex: 1; }
        .help-link { color: #111; text-decoration: none; }
        .help-link:hover { text-decoration: underline; }
        .qr-box img { display: block; width: 62px; height: 62px; image-rendering: pixelated; }
        .table-wrap { width: 100%; }
        /* ── Mobile / tablet screens (print keeps the A4 layout above) ── */
        @media screen and (max-width: 820px) {
          .page { width: 100%; max-width: 100%; min-height: 0; padding: 16px 14px 90px; }
          .no-print { left: 12px; right: 12px; }
          .no-print button { flex: 1; justify-content: center; padding: 12px 14px; }
          .header { flex-direction: column; gap: 10px; }
          .brand-name { font-size: 20px; }
          .nz-logo { width: 42px; height: 42px; font-size: 16px; }
          .title-row { flex-direction: column; align-items: stretch; gap: 12px; }
          .invoice-title { font-size: 30px; }
          .meta-box { min-width: 0; }
          .info-row, .footer-row { grid-template-columns: 1fr; }
          .info-key { min-width: 90px; }
          .info-val { min-width: 0; overflow-wrap: anywhere; }
          .table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
          .table-wrap table { min-width: 460px; }
          .totals-table { width: 100%; }
          .perks { flex-wrap: wrap; }
          .help-line { overflow-wrap: anywhere; }
        }
        @media screen and (max-width: 820px) {
          .no-print { bottom: calc(12px + env(safe-area-inset-bottom, 0px)); }
        }
      `;

export default function InvoicePrintPage({ data }: { data: InvoiceData }) {
  useEffect(() => {
    document.title = `Invoice ${data.orderNumber} – Neeshanz`;
  }, [data.orderNumber]);

  const { lines: discountLines, freeDelivery: freeDeliveryOffer } = orderBreakdown(data.breakdown);

  const addr = [data.customer.address, data.customer.upazila, data.customer.district, data.customer.division]
    .filter(Boolean).join(", ");

  const invoiceNo = "NZ-" + new Date(data.createdAt).toISOString().slice(0, 10).replace(/-/g, "") + "-" +
    data.orderNumber.replace("NZ-", "").slice(-3).padStart(3, "0");

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: INVOICE_CSS }} />

      {/* Print + Close buttons */}
      <div className="no-print">
        <button className="btn-close" onClick={() => window.close()}>বন্ধ করুন</button>
        <button className="btn-print" onClick={() => window.print()}>
          <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M12 16l-4-4h3V4h2v8h3l-4 4zM4 18h16v2H4z" fill="currentColor" stroke="none"/>
          </svg>
          PDF ডাউনলোড করুন
        </button>
      </div>

      <div className="page">
        {/* ── HEADER ── */}
        <div className="header">
          {/* Same mark as the site header (app/(main)/components/Logo.tsx) */}
          <div className="brand-block">
            <div className="nz-logo">NZ</div>
            <div>
              <div className="brand-name">NEESHANZ</div>
              <div className="brand-sub">NEXT LEVEL TEES</div>
            </div>
          </div>
        </div>

        {/* ── INVOICE TITLE + META ── */}
        <div className="title-row">
          <div>
            <div className="invoice-title">Invoice</div>
            <div className="invoice-thanks">Thank you for shopping with NeeshanZ! ♥</div>
          </div>
          <div className="meta-box">
            <div className="meta-row">
              <div className="meta-icon">
                <svg width="14" height="14" fill="none" stroke="#111" strokeWidth="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h6"/></svg>
              </div>
              <div>
                <div className="meta-label">Invoice No.</div>
                <div className="meta-value">{invoiceNo}</div>
              </div>
            </div>
            <div className="meta-row">
              <div className="meta-icon">
                <svg width="14" height="14" fill="none" stroke="#111" strokeWidth="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
              </div>
              <div>
                <div className="meta-label">Order Date</div>
                <div className="meta-value">{fmtDate(data.createdAt)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* ── CUSTOMER + ORDER SUMMARY ── */}
        <div className="info-row">
          {/* Customer */}
          <div className="info-card">
            <div className="info-card-title">
              <div className="info-icon">
                <svg width="14" height="14" fill="none" stroke="#fff" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
              </div>
              Customer Details
            </div>
            <div className="info-row-item"><span className="info-key">Name</span><span className="info-val">{data.customer.name}</span></div>
            <div className="info-row-item"><span className="info-key">Phone</span><span className="info-val">{data.customer.phone}</span></div>
            {data.customer.email && <div className="info-row-item"><span className="info-key">Email</span><span className="info-val">{data.customer.email}</span></div>}
            <div className="info-row-item"><span className="info-key">Shipping Address</span><span className="info-val">{addr || "—"}</span></div>
          </div>

          {/* Order Summary */}
          <div className="info-card">
            <div className="info-card-title">
              <div className="info-icon">
                <svg width="14" height="14" fill="none" stroke="#fff" strokeWidth="2" viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-4 0v2M9 11v6M15 11v6"/></svg>
              </div>
              Order Summary
            </div>
            <div className="info-row-item"><span className="info-key">Order ID</span><span className="info-val">#{data.orderNumber}</span></div>
            <div className="info-row-item"><span className="info-key">Payment Method</span><span className="info-val">{paymentLabel(data.payment)}</span></div>
            <div className="info-row-item"><span className="info-key">Delivery Charge</span><span className="info-val">{data.deliveryCharge > 0 ? fmt(data.deliveryCharge) : "Free"}</span></div>
            <div className="info-row-item"><span className="info-key">Delivery Area</span><span className="info-val">{data.delivery.area || data.customer.district || "—"}</span></div>
            {data.delivery.trackingNumber && <div className="info-row-item"><span className="info-key">Tracking</span><span className="info-val">{data.delivery.trackingNumber}</span></div>}
          </div>
        </div>

        {/* ── ITEMS TABLE ── */}
        <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th style={{ width: 32 }}>#</th>
              <th>Product</th>
              <th style={{ width: 72 }}>Quantity</th>
              <th style={{ width: 100 }}>Unit Price</th>
              <th style={{ width: 100 }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>
                  <span className="product-name">{item.name}</span>
                  {(item.size || item.color) && (
                    <span className="product-meta">{[item.color, item.size].filter(Boolean).join(" · ")}</span>
                  )}
                </td>
                <td>{item.quantity}</td>
                <td>{fmt(item.unitPrice)}</td>
                <td>{fmt(item.totalPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>

        {/* ── TOTALS ── */}
        <div className="totals">
          <div className="totals-table">
            <div className="totals-row">
              <span>Subtotal</span>
              <span>{fmt(data.subtotal)}</span>
            </div>
            {discountLines.map((l, i) => (
              <div key={i} className="totals-row discount-row">
                <span>
                  {l.kind === "offer" ? (
                    <>Offer: <b>{l.label}</b></>
                  ) : l.kind === "coupon" ? (
                    <>Coupon{l.label ? <> (<b>{l.label}</b>)</> : null}</>
                  ) : (
                    "Discount"
                  )}
                </span>
                <span>−{fmt(l.amount)}</span>
              </div>
            ))}
            <div className="totals-row">
              <span>
                Delivery Charge
                {freeDeliveryOffer && <span className="offer-note">Offer: {freeDeliveryOffer.title}</span>}
              </span>
              <span>
                {freeDeliveryOffer ? (
                  <><s className="was">{fmt(freeDeliveryOffer.amount)}</s> Free</>
                ) : data.deliveryCharge > 0 ? (
                  fmt(data.deliveryCharge)
                ) : (
                  "Free"
                )}
              </span>
            </div>
            <div className="totals-row total">
              <span>Total Amount</span>
              <span>{fmt(data.totalAmount)}</span>
            </div>
          </div>
        </div>

        {/* ── FOOTER ── */}
        <div className="footer-row">
          {/* Confirmed */}
          <div className="footer-card">
            <div className="confirmed-icon">✓</div>
            <div className="confirmed-title">Order Confirmed!</div>
            <div className="confirmed-body">
              Your order has been received and is being processed. You will get a notification soon.
            </div>
            <div className="perks">
              <div className="perk">
                <svg width="14" height="14" fill="none" stroke="#111" strokeWidth="2" viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-4 0v2"/></svg>
                <span>Free Delivery<br/><span style={{ fontWeight: 400, color: "#777" }}>All Bangladesh</span></span>
              </div>
              <div className="perk">
                <svg width="14" height="14" fill="none" stroke="#111" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                <span>Safe &amp; Secure<br/><span style={{ fontWeight: 400, color: "#777" }}>Shopping</span></span>
              </div>
              <div className="perk">
                <svg width="14" height="14" fill="none" stroke="#111" strokeWidth="2" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 11a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 0h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 7.57a16 16 0 0 0 6 6l.95-.95a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21.73 15"/></svg>
                <span>24/7 Support</span>
              </div>
            </div>
          </div>

          {/* Help */}
          <div className="footer-card">
            <div className="help-title">Need Help?</div>
            <div className="help-sub">Feel free to contact us anytime.</div>
            <div className="help-content">
              <div className="help-lines">
                {data.store.phone && (
                  <div className="help-line">
                    <svg width="14" height="14" fill="none" stroke="#111" strokeWidth="2" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 11a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 0h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 7.57a16 16 0 0 0 6 6l.95-.95a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21.73 15"/></svg>
                    {data.store.phone}
                  </div>
                )}
                <div className="help-line">
                  <svg width="14" height="14" fill="none" stroke="#111" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                  <a href={`https://${data.store.website}`} target="_blank" rel="noopener noreferrer" className="help-link">
                    {data.store.website}
                  </a>
                </div>
              </div>
              <div className="help-right">
                <div className="qr-box">
                  {/* Plain <img>: a tiny static QR needs no optimizer, and it must load reliably for print */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/help-qr.png" alt="QR code for NeeshanZ support" width={70} height={70} />
                </div>
                <div className="qr-label">Scan for Support</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
