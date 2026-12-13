import "server-only";
import type { SavedCustomerOrder } from "@/app/store-data";

const paymentLabels = {
  cash_on_delivery: "Cash on Delivery",
  bank_transfer: "Bank Transfer",
  easypaisa: "Easypaisa",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function formatPkr(cents: number) {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new Error("Order email contains an invalid cents amount.");
  }
  return `PKR ${new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cents / 100)}`;
}

function getBaseUrl() {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const deploymentHost = process.env.VERCEL_URL?.trim();
  const baseUrl = configuredUrl ||
    (deploymentHost
      ? `https://${deploymentHost}`
      : process.env.NODE_ENV === "development"
        ? "http://localhost:3000"
        : "https://monabah.com");
  const parsedUrl = new URL(baseUrl);
  const localHttp = parsedUrl.protocol === "http:" &&
    ["localhost", "127.0.0.1", "::1"].includes(parsedUrl.hostname);
  if (parsedUrl.protocol !== "https:" && !localHttp) {
    throw new Error("Set NEXT_PUBLIC_SITE_URL to an HTTPS storefront URL.");
  }
  if (parsedUrl.username || parsedUrl.password) {
    throw new Error("NEXT_PUBLIC_SITE_URL must not contain credentials.");
  }
  return parsedUrl.origin;
}

function buildEmail(order: SavedCustomerOrder, trackingUrl: string) {
  const address = [order.streetAddress, order.city, order.postalCode].filter(Boolean).join(", ");
  const orderDate = new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi",
  }).format(new Date(order.createdAt));
  const paymentMethod = paymentLabels[order.paymentMethod];
  const htmlItems = order.items.map((item) => {
    const variant = item.variant ? ` · ${escapeHtml(item.variant)}` : "";
    const lineTotal = formatPkr(item.unitPriceCents * item.quantity);
    return `
      <tr>
        <td style="padding:14px 0;border-bottom:1px solid #eee9e1;color:#181818;">
          <strong>${escapeHtml(item.name)}</strong>${variant}
          <div style="padding-top:5px;color:#6b675f;font-size:13px;">
            Qty ${item.quantity} · ${formatPkr(item.unitPriceCents)} each
          </div>
        </td>
        <td align="right" style="padding:14px 0;border-bottom:1px solid #eee9e1;color:#181818;white-space:nowrap;">
          ${lineTotal}
        </td>
      </tr>`;
  }).join("");
  const textItems = order.items.map((item) => {
    const variant = item.variant ? ` (${item.variant})` : "";
    return `${item.name}${variant} — Qty ${item.quantity} × ${formatPkr(item.unitPriceCents)} = ${formatPkr(item.unitPriceCents * item.quantity)}`;
  }).join("\n");
  const safeTrackingUrl = escapeHtml(trackingUrl);

  return {
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#FAF8F5;color:#181818;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#ffffff;">
      <tr><td style="padding:36px 36px 28px;border-bottom:1px solid #eee9e1;">
        <p style="margin:0;color:#A68A56;font-size:11px;font-weight:bold;letter-spacing:3px;">MONABAH</p>
        <h1 style="margin:18px 0 8px;color:#181818;font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:normal;">Your order is confirmed.</h1>
        <p style="margin:0;color:#6b675f;font-size:14px;line-height:1.6;">Thank you, ${escapeHtml(order.fullName)}. We’re preparing your order.</p>
      </td></tr>
      <tr><td style="padding:26px 36px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;line-height:1.6;">
          <tr><td style="padding:5px 0;color:#6b675f;">Order reference</td><td align="right" style="padding:5px 0;color:#181818;font-weight:bold;">${escapeHtml(order.orderId)}</td></tr>
          <tr><td style="padding:5px 0;color:#6b675f;">Order date</td><td align="right" style="padding:5px 0;color:#181818;">${escapeHtml(orderDate)}</td></tr>
          <tr><td style="padding:5px 0;color:#6b675f;">Payment</td><td align="right" style="padding:5px 0;color:#181818;">${escapeHtml(paymentMethod)}</td></tr>
        </table>
        <h2 style="margin:28px 0 8px;color:#181818;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:normal;">Order summary</h2>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #eee9e1;font-size:14px;line-height:1.5;">
          ${htmlItems}
        </table>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:14px;font-size:14px;line-height:1.8;">
          <tr><td style="color:#6b675f;">Subtotal</td><td align="right" style="color:#181818;">${formatPkr(order.subtotalCents)}</td></tr>
          <tr><td style="color:#181818;font-weight:bold;">Total</td><td align="right" style="color:#181818;font-weight:bold;">${formatPkr(order.totalCents)}</td></tr>
        </table>
        <h2 style="margin:28px 0 8px;color:#181818;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:normal;">Shipping address</h2>
        <p style="margin:0;color:#6b675f;font-size:14px;line-height:1.7;">${escapeHtml(address)}</p>
        <p style="margin:28px 0 0;">
          <a href="${safeTrackingUrl}" style="display:inline-block;padding:13px 20px;background:#181818;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">Track your order</a>
        </p>
        <p style="margin:16px 0 0;color:#6b675f;font-size:12px;line-height:1.6;">You can also open this tracking link any time:<br><a href="${safeTrackingUrl}" style="color:#A68A56;word-break:break-all;">${safeTrackingUrl}</a></p>
      </td></tr>
      <tr><td style="padding:20px 36px;background:#FAF8F5;color:#6b675f;font-size:12px;line-height:1.6;">With love,<br><strong style="color:#181818;">MONABAH</strong><br>Customer support: <a href="mailto:monabah245@gmail.com" style="color:#A68A56;">monabah245@gmail.com</a></td></tr>
    </table>
  </body>
</html>`,
    text: `MONABAH — Order Confirmed

Thank you, ${order.fullName}. We’re preparing your order.

Order reference: ${order.orderId}
Order date: ${orderDate}
Payment: ${paymentMethod}

Order summary:
${textItems}

Subtotal: ${formatPkr(order.subtotalCents)}
Total: ${formatPkr(order.totalCents)}

Shipping address:
${address}

Track your order: ${trackingUrl}

With love,
MONABAH
Customer support: monabah245@gmail.com
`,
  };
}

export async function sendOrderConfirmationEmail(order: SavedCustomerOrder) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is not configured.");
  if (!/^[0-9a-f]{64}$/.test(order.trackingToken)) {
    throw new Error("Order email received an invalid tracking token.");
  }

  const trackingUrl = new URL(
    `/orders/track/${order.trackingToken}`,
    getBaseUrl(),
  ).toString();
  const email = buildEmail(order, trackingUrl);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.ORDER_FROM_EMAIL || "MONABAH <orders@monabah.com>",
      reply_to: "monabah245@gmail.com",
      to: [order.email],
      subject: `Order Confirmed — ${order.orderId} | MONABAH`,
      html: email.html,
      text: email.text,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(`Resend returned HTTP ${response.status}.`);
  }
}
