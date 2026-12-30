import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";
export interface InvoiceOrder {
  orderNo: string;
  status?: string;
  createdAt?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  paymentMethod?: string;
  note?: string;
  shippingCost?: number;
  discountTotal?: number;
  total?: number;
  items?: Array<{
    productName?: string;
    qtyOrdered?: number;
    qty?: number;
    unitPrice?: number;
    price?: number;
  }>;
}

function escapeHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function extractAddress(note?: string): string {
  if (!note) return "-";
  const m = note.match(/Address:\s*([^|]+)/i);
  if (m && m[1]) return m[1].trim();
  return note;
}

export function downloadOrderInvoice(order: InvoiceOrder, storeName = "Online Store") {
  if (typeof window === "undefined") return;

  const items = Array.isArray(order.items) ? order.items : [];
  const itemsSubtotal = items.reduce((sum, it) => {
    const qty = Number(it.qtyOrdered ?? it.qty ?? 1);
    const price = Number(it.unitPrice ?? it.price ?? 0);
    return sum + qty * price;
  }, 0);
  const grandTotal = Number(order.total ?? itemsSubtotal);
  const shippingCost = Number(order.shippingCost ?? Math.max(0, grandTotal - itemsSubtotal));
  const discountTotal = Number(order.discountTotal ?? 0);
  const statusText = (order.status || "PENDING").toUpperCase();
  const statusColor =
    statusText === "DELIVERED" || statusText === "COMPLETED" || statusText === "CONFIRMED"
      ? { bg: "#ecfdf5", text: "#047857", border: "#a7f3d0" }
      : statusText === "CANCELLED"
      ? { bg: "#fff1f2", text: "#be123c", border: "#fecdd3" }
      : { bg: "#fff7ed", text: "#c2410c", border: "#fed7aa" };

  const dateStr = order.createdAt
    ? new Date(order.createdAt).toLocaleString(getActiveIntlLocale(), {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : new Date().toLocaleDateString();

  const rowsHtml = items
    .map((it, idx) => {
      const qty = Number(it.qtyOrdered ?? it.qty ?? 1);
      const unit = Number(it.unitPrice ?? it.price ?? 0);
      const rowBg = idx % 2 === 1 ? "background:#fcfaf7;" : "";
      return `
        <tr style="${rowBg}">
          <td style="padding:12px 14px;border-bottom:1px solid #f5ebe0;color:#78716c;font-weight:600;">${String(idx + 1).padStart(2, "0")}</td>
          <td style="padding:12px 14px;border-bottom:1px solid #f5ebe0;font-weight:600;color:#1c1917;">${escapeHtml(it.productName || "Item")}</td>
          <td style="padding:12px 14px;border-bottom:1px solid #f5ebe0;text-align:center;color:#44403c;">${qty}</td>
          <td style="padding:12px 14px;border-bottom:1px solid #f5ebe0;text-align:right;color:#57534e;">${getCurrencySymbol()}${unit.toLocaleString()}</td>
          <td style="padding:12px 14px;border-bottom:1px solid #f5ebe0;text-align:right;font-weight:700;color:#1c1917;">${getCurrencySymbol()}${(qty * unit).toLocaleString()}</td>
        </tr>
      `;
    })
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice #${escapeHtml(order.orderNo)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1c1917; margin: 0; padding: 28px 16px; background: #faf8f5; }
    .toolbar { max-width: 820px; margin: 0 auto 14px; display: flex; justify-content: flex-end; gap: 10px; }
    .btn-print { background: #ea580c; color: #fff; border: none; padding: 10px 18px; border-radius: 10px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .btn-print:hover { background: #c2410c; }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #fed7aa; border-radius: 18px; overflow: hidden; box-shadow: 0 12px 32px rgba(28,25,23,0.06); }
    .banner { background: linear-gradient(135deg, #1c1917 0%, #292524 65%, #7c2d12 100%); color: #fff; padding: 28px 32px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .brand { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; }
    .sub-brand { font-size: 12px; color: #fdba74; margin-top: 4px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
    .inv-badge { text-align: right; }
    .inv-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.14em; color: #d6d3d1; }
    .inv-no { font-size: 20px; font-weight: 800; font-family: ui-monospace, monospace; margin-top: 2px; color: #fff; }
    .body { padding: 28px 32px; }
    .meta-strip { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding-bottom: 18px; margin-bottom: 22px; border-bottom: 1px dashed #fed7aa; font-size: 12px; color: #57534e; }
    .status-pill { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; background: ${statusColor.bg}; color: ${statusColor.text}; border: 1px solid ${statusColor.border}; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; font-size: 12px; }
    .card { background: #faf8f5; border: 1px solid #f5e6d3; border-radius: 12px; padding: 15px 16px; }
    .card h4 { margin: 0 0 8px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #ea580c; font-weight: 800; }
    .card p { margin: 3px 0; color: #44403c; line-height: 1.5; }
    .card strong { color: #1c1917; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 24px; border: 1px solid #f5e6d3; border-radius: 12px; overflow: hidden; }
    th { background: #fff7ed; padding: 11px 14px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #9a3412; border-bottom: 1px solid #fed7aa; }
    .bottom { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; flex-wrap: wrap; }
    .note-box { flex: 1; min-width: 220px; background: #fff7ed; border: 1px solid #fed7aa; border-radius: 12px; padding: 12px 14px; font-size: 11px; color: #7c2d12; }
    .totals-box { width: 280px; background: #faf8f5; border: 1px solid #f5e6d3; border-radius: 12px; padding: 14px 16px; font-size: 12.5px; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; color: #57534e; }
    .totals-grand { margin-top: 8px; padding-top: 10px; border-top: 2px solid #fed7aa; font-size: 16px; font-weight: 800; color: #ea580c; }
    .footer { background: #faf5ee; border-top: 1px solid #f5e6d3; padding: 16px 32px; display: flex; justify-content: space-between; font-size: 11px; color: #78716c; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .sheet { border: none; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn-print" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    <div class="banner">
      <div>
        <div class="brand">${escapeHtml(storeName)}</div>
        <div class="sub-brand">Official Sales Invoice</div>
      </div>
      <div class="inv-badge">
        <div class="inv-label">Invoice Number</div>
        <div class="inv-no">#${escapeHtml(order.orderNo)}</div>
      </div>
    </div>

    <div class="body">
      <div class="meta-strip">
        <div><strong>Issued Date:</strong> ${escapeHtml(dateStr)}</div>
        <div><span class="status-pill">${escapeHtml(statusText)}</span></div>
      </div>

      <div class="grid">
        <div class="card">
          <h4>Billed To</h4>
          <p><strong>${escapeHtml(order.customerName || "Customer")}</strong></p>
          <p>Phone: ${escapeHtml(order.customerPhone || "-")}</p>
          ${order.customerEmail ? `<p>Email: ${escapeHtml(order.customerEmail)}</p>` : ""}
        </div>
        <div class="card">
          <h4>Shipping &amp; Payment</h4>
          <p>Address: ${escapeHtml(extractAddress(order.note))}</p>
          <p>Payment Method: <strong>${escapeHtml(order.paymentMethod || "COD")}</strong></p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width:48px;">#</th>
            <th>Item Description</th>
            <th style="text-align:center;width:70px;">Qty</th>
            <th style="text-align:right;width:110px;">Unit Price</th>
            <th style="text-align:right;width:120px;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || `<tr><td colspan="5" style="padding:16px;text-align:center;color:#78716c;">No items</td></tr>`}
        </tbody>
      </table>

      <div class="bottom">
        <div class="note-box">
          <strong>Terms &amp; Notes:</strong><br/>
          Thank you for your order. Please keep this invoice for warranty, returns, or order tracking inquiries.
        </div>

        <div class="totals-box">
          <div class="totals-row">
            <span>Items Subtotal</span>
            <span>${getCurrencySymbol()}${itemsSubtotal.toLocaleString()}</span>
          </div>
          ${
            shippingCost > 0
              ? `<div class="totals-row"><span>Delivery Fee</span><span>${getCurrencySymbol()}${shippingCost.toLocaleString()}</span></div>`
              : ""
          }
          ${
            discountTotal > 0
              ? `<div class="totals-row"><span>Discount</span><span>-${getCurrencySymbol()}${discountTotal.toLocaleString()}</span></div>`
              : ""
          }
          <div class="totals-row totals-grand">
            <span>Grand Total</span>
            <span>${getCurrencySymbol()}${grandTotal.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="footer">
      <span>${escapeHtml(storeName)} &bull; E-Commerce Invoice</span>
      <span>Generated on ${escapeHtml(new Date().toLocaleDateString(getActiveIntlLocale(), { month: "short", day: "numeric", year: "numeric" }))}</span>
    </div>
  </div>
</body>
</html>`;

  const win = window.open("", "_blank", "width=920,height=780");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}
