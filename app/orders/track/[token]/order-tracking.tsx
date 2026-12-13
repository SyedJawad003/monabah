"use client";

import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { PaymentMethod } from "../../../store-catalog";
import { formatPriceFromCents } from "../../../store-catalog";

type TrackedOrder = {
  id: string;
  status: "processing" | "shipped" | "delivered" | "cancelled";
  subtotalCents: number;
  totalCents: number;
  createdAt: string;
  shippedAt: string | null;
  deliveredAt: string | null;
  trackingNumber: string | null;
  paymentMethod: PaymentMethod;
  items: {
    name: string;
    sku: string;
    optionLabel: string;
    quantity: number;
    unitPriceCents: number;
  }[];
};

type ConfirmationEmailNotice = {
  email: string;
  sent: boolean;
};

function parseConfirmationEmailNotice(value: string | null): ConfirmationEmailNotice | null {
  if (!value) return null;

  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "email" in parsed &&
      typeof parsed.email === "string" &&
      "sent" in parsed &&
      typeof parsed.sent === "boolean"
    ) {
      return { email: parsed.email, sent: parsed.sent };
    }
    throw new Error("The saved order confirmation notice is invalid.");
  } catch (storageError) {
    console.error("Could not parse the order confirmation notice.", storageError);
    return null;
  }
}

const paymentLabels: Record<PaymentMethod, string> = {
  cash_on_delivery: "Cash on delivery",
  bank_transfer: "Bank transfer",
  easypaisa: "Easypaisa",
};

function formatDate(value: string | null) {
  if (!value) return "Awaiting update";
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function OrderTracking({ token }: { token: string }) {
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [qrCode, setQrCode] = useState("");
  const [error, setError] = useState("");
  const [qrError, setQrError] = useState("");
  const [receiptError, setReceiptError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const hasOrder = useRef(false);

  const noticeKey = `monabah:order-confirmation:${token}`;
  const subscribeToEmailNotice = useCallback((onStoreChange: () => void) => {
    window.addEventListener("monabah:order-confirmation", onStoreChange);
    return () => window.removeEventListener("monabah:order-confirmation", onStoreChange);
  }, []);
  const getEmailNoticeSnapshot = useCallback(() => {
    try {
      return window.sessionStorage.getItem(noticeKey);
    } catch (storageError) {
      console.error("Could not load the order confirmation notice.", storageError);
      return null;
    }
  }, [noticeKey]);
  const savedEmailNotice = useSyncExternalStore(
    subscribeToEmailNotice,
    getEmailNoticeSnapshot,
    () => null,
  );
  const emailNotice = useMemo(
    () => parseConfirmationEmailNotice(savedEmailNotice),
    [savedEmailNotice],
  );

  const refreshOrder = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch(`/api/orders/track/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      const result = await response.json() as TrackedOrder | { error?: string };
      if (!response.ok) {
        throw new Error("error" in result && result.error
          ? result.error
          : "We couldn’t find this order.");
      }
      if (!("id" in result) || !Array.isArray(result.items)) {
        throw new Error("The order status response was invalid.");
      }
      hasOrder.current = true;
      setOrder(result);
      setError("");
    } catch (requestError) {
      if (!hasOrder.current) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "We couldn’t load your order.",
        );
      }
    } finally {
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    const initialRequest = window.setTimeout(() => void refreshOrder(), 0);
    const timer = window.setInterval(() => void refreshOrder(), 20_000);
    return () => {
      window.clearTimeout(initialRequest);
      window.clearInterval(timer);
    };
  }, [refreshOrder]);

  const trackingPath = `/orders/track/${encodeURIComponent(token)}`;
  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(`${window.location.origin}${trackingPath}`, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: "M",
    }).then((dataUrl) => {
      if (active) setQrCode(dataUrl);
    }).catch((qrError: unknown) => {
      console.error("Could not generate the order tracking QR code.", qrError);
      if (active) setQrError("The tracking QR code could not be generated.");
    });
    return () => {
      active = false;
    };
  }, [trackingPath]);

  async function downloadReceipt() {
    if (!order) return;
    setReceiptError("");
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF();
      const left = 20;
      let y = 24;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(23);
      pdf.text("MONABAH", left, y);
      y += 12;
      pdf.setFontSize(15);
      pdf.text("Order receipt", left, y);
      y += 10;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(`Order: ${order.id}`, left, y);
      y += 6;
      pdf.text(`Placed: ${formatDate(order.createdAt)}`, left, y);
      y += 6;
      pdf.text(`Payment: ${paymentLabels[order.paymentMethod]}`, left, y);
      y += 12;
      pdf.setFont("helvetica", "bold");
      pdf.text("Items", left, y);
      y += 7;
      pdf.setFont("helvetica", "normal");
      for (const item of order.items) {
        const name = item.optionLabel ? `${item.name} (${item.optionLabel})` : item.name;
        const lines = pdf.splitTextToSize(`${name} · Qty ${item.quantity}`, 120) as string[];
        if (y + lines.length * 5 + 9 > 260) {
          pdf.addPage();
          y = 24;
        }
        pdf.text(lines, left, y);
        pdf.text(formatPriceFromCents(item.unitPriceCents * item.quantity), 190, y, { align: "right" });
        y += lines.length * 5 + 4;
      }
      y += 3;
      pdf.setFont("helvetica", "bold");
      pdf.text(`Total: ${formatPriceFromCents(order.totalCents)}`, left, y);
      y += 9;
      pdf.setFont("helvetica", "normal");
      pdf.text(`Status: ${order.status[0].toUpperCase()}${order.status.slice(1)}`, left, y);
      y += 12;
      if (qrCode) {
        if (y + 55 > 280) {
          pdf.addPage();
          y = 24;
        }
        pdf.text("Scan to check your latest order status", left, y);
        pdf.addImage(qrCode, "PNG", left, y + 4, 42, 42);
        pdf.text(`${window.location.origin}${trackingPath}`, left, y + 52, { maxWidth: 170 });
      }
      pdf.save(`monabah-receipt-${order.id}.pdf`);
    } catch (downloadError) {
      console.error("Could not create the MONABAH order receipt.", downloadError);
      setReceiptError("The receipt could not be downloaded. Please try again.");
    }
  }

  return (
    <main className="tracking-page">
      <header className="tracking-heading">
        <p className="eyebrow">{error && !order ? "Order lookup" : "Order confirmed"}</p>
        <h1>{error && !order ? "We couldn’t find it." : "Thank you for your order."}</h1>
        <p>
          {error && !order
            ? error
            : "Your receipt and live order tracking are ready below."}
        </p>
        {emailNotice && order && (
          <p
            className={`tracking-email-notice${emailNotice.sent ? "" : " tracking-email-notice--failed"}`}
            role={emailNotice.sent ? "status" : "alert"}
          >
            {emailNotice.sent
              ? "Order confirmation sent to your email address: "
              : "Your order is confirmed, but we couldn’t send the confirmation email to "}
            <strong>{emailNotice.email}</strong>
            {!emailNotice.sent && ". Please contact MONABAH if you need help."}
          </p>
        )}
      </header>

      {order ? (
        <>
          <div className="tracking-content">
            <section className="tracking-card tracking-receipt">
              <div className="tracking-card__heading">
                <div>
                  <p className="eyebrow">Receipt</p>
                  <h2>{order.id}</h2>
                </div>
                <span className={`status-pill status-pill--${order.status}`}>
                  {order.status}
                </span>
              </div>
              <p className="tracking-date">Placed {formatDate(order.createdAt)}</p>
              <div className="tracking-items">
                {order.items.map((item, index) => (
                  <div className="tracking-item" key={`${item.sku}-${index}`}>
                    <span>
                      <strong>{item.name}</strong>
                      <small>
                        {item.optionLabel ? `${item.optionLabel} · ` : ""}
                        Qty {item.quantity}
                      </small>
                    </span>
                    <strong>{formatPriceFromCents(item.unitPriceCents * item.quantity)}</strong>
                  </div>
                ))}
              </div>
              <div className="tracking-total">
                <span>Total</span>
                <strong>{formatPriceFromCents(order.totalCents)}</strong>
              </div>
              <p className="tracking-payment">
                Payment method: <strong>{paymentLabels[order.paymentMethod]}</strong>
              </p>
              {order.paymentMethod !== "cash_on_delivery" && (
                <p className="payment-followup">
                  We’ll contact you with transfer instructions. Please wait for confirmation before sending payment.
                </p>
              )}
              <button className="button button--dark" type="button" onClick={() => void downloadReceipt()}>
                Download receipt (PDF)
              </button>
              {receiptError && <p className="form-error" role="alert">{receiptError}</p>}
            </section>

            <aside className="tracking-card tracking-status">
              <p className="eyebrow">Live tracking</p>
              <h2>Your order, in progress.</h2>
              <ol className="tracking-timeline">
                <li className="is-complete">
                  <span />
                  <div><strong>Processing</strong><small>{formatDate(order.createdAt)}</small></div>
                </li>
                <li className={order.shippedAt ? "is-complete" : ""}>
                  <span />
                  <div><strong>Shipped</strong><small>{formatDate(order.shippedAt)}</small></div>
                </li>
                <li className={order.deliveredAt ? "is-complete" : ""}>
                  <span />
                  <div><strong>Delivered</strong><small>{formatDate(order.deliveredAt)}</small></div>
                </li>
                {order.status === "cancelled" && (
                  <li className="is-cancelled"><span /><div><strong>Cancelled</strong></div></li>
                )}
              </ol>
              {order.trackingNumber && (
                <p className="tracking-carrier"><strong>Carrier tracking:</strong> {order.trackingNumber}</p>
              )}
              <div className="tracking-qr">
                {qrCode ? (
                  <Image src={qrCode} alt="QR code to track this order" width={160} height={160} unoptimized />
                ) : (
                  <div className="tracking-qr__placeholder" aria-label="Generating tracking QR code" />
                )}
                <p>{qrError || "Scan this code any time to see the latest status."}</p>
              </div>
              <button className="tracking-refresh" type="button" onClick={() => void refreshOrder()} disabled={refreshing}>
                {refreshing ? "Checking…" : "Refresh status"}
              </button>
            </aside>
          </div>
          <p className="tracking-footnote">
            Status refreshes automatically every 20 seconds. Keep this private tracking link to revisit your order.
          </p>
        </>
      ) : (
        <div className="tracking-error">
          {!error && <p>Loading your order details…</p>}
          {error && <p role="alert">{error}</p>}
          <Link className="button button--dark" href="/#shop">Return to the store</Link>
        </div>
      )}
    </main>
  );
}
