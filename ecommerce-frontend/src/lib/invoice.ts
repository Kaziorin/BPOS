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
  const dateStr = order.createdAt
    ? new Date(order.createdAt).toLocaleString("en-US", {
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
      return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #f3e8dc;">${idx + 1}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #f3e8dc;font-weight:600;">${escapeHtml(it.productName || "Item")}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #f3e8dc;text-align:center;">${qty}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #f3e8dc;text-align:right;">৳${unit.toLocaleString()}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #f3e8dc;text-align:right;font-weight:700;">৳${(qty * unit).toLocaleString()}</td>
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
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1c1917; margin: 0; padding: 32px; background: #fff; }
    .container { max-width: 780px; margin: 0 auto; border: 1px solid #fed7aa; border-radius: 16px; padding: 28px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #ffedd5; padding-bottom: 18px; margin-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 800; color: #ea580c; }
    .meta { text-align: right; font-size: 12px; color: #57534e; }
    .meta strong { font-size: 15px; color: #1c1917; display: block; font-family: monospace; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; font-size: 12px; }
    .box { background: #faf8f5; border: 1px solid #ffedd5; border-radius: 12px; padding: 14px; }
    .box h4 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #ea580c; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 20px; }
    th { background: #faf5ee; padding: 10px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #57534e; border-bottom: 1px solid #fed7aa; }
    .totals { display: flex; justify-content: flex-end; }
    .totals-box { width: 260px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #f5f5f4; }
    .totals-grand { font-size: 16px; font-weight: 800; color: #ea580c; border-bottom: none; padding-top: 10px; }
    .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid #ffedd5; font-size: 11px; color: #78716c; text-align: center; }
    @media print { body { padding: 0; } .container { border: none; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <div class="brand">${escapeHtml(storeName)}</div>
        <div style="font-size:12px;color:#78716c;margin-top:4px;">Official Order Invoice</div>
      </div>
      <div class="meta">
        <strong>#${escapeHtml(order.orderNo)}</strong>
        <div>Date: ${escapeHtml(dateStr)}</div>
        <div>Status: ${escapeHtml((order.status || "PENDING").toUpperCase())}</div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <h4>Customer Details</h4>
        <div><strong>${escapeHtml(order.customerName || "Customer")}</strong></div>
        <div>Phone: ${escapeHtml(order.customerPhone || "-")}</div>
        ${order.customerEmail ? `<div>Email: ${escapeHtml(order.customerEmail)}</div>` : ""}
      </div>
      <div class="box">
        <h4>Delivery &amp; Payment</h4>
        <div>Address: ${escapeHtml(extractAddress(order.note))}</div>
        ${order.paymentMethod ? `<div>Payment: ${escapeHtml(order.paymentMethod)}</div>` : ""}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Product</th>
          <th style="text-align:center;">Qty</th>
          <th style="text-align:right;">Price</th>
          <th style="text-align:right;">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="5" style="padding:14px;text-align:center;color:#78716c;">No items</td></tr>`}
      </tbody>
    </table>

    <div class="totals">
      <div class="totals-box">
        <div class="totals-row">
          <span>Items Subtotal</span>
          <span>৳${itemsSubtotal.toLocaleString()}</span>
        </div>
        ${
          Number(order.shippingCost || 0) > 0
            ? `<div class="totals-row"><span>Delivery Fee</span><span>৳${Number(order.shippingCost).toLocaleString()}</span></div>`
            : ""
        }
        ${
          Number(order.discountTotal || 0) > 0
            ? `<div class="totals-row"><span>Discount</span><span>-৳${Number(order.discountTotal).toLocaleString()}</span></div>`
            : ""
        }
        <div class="totals-row totals-grand">
          <span>Grand Total</span>
          <span>৳${grandTotal.toLocaleString()}</span>
        </div>
      </div>
    </div>

    <div class="footer">
      Thank you for shopping with ${escapeHtml(storeName)}.
    </div>
  </div>
  <script>window.onload = function() { window.focus(); window.print(); };</script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=880,height=720");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}
