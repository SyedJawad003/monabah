"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState, useSyncExternalStore } from "react";
import {
  clearCart,
  getCartSnapshot,
  getServerCartSnapshot,
  subscribeToCart,
} from "../cart-store";
import { formatPrice, type PaymentMethod } from "../store-catalog";

const paymentOptions: {
  id: PaymentMethod;
  title: string;
  description: string;
}[] = [
  {
    id: "cash_on_delivery",
    title: "Cash on delivery",
    description: "Pay in cash when your order arrives.",
  },
  {
    id: "bank_transfer",
    title: "Bank transfer",
    description: "We’ll share bank transfer instructions after you place your order.",
  },
  {
    id: "easypaisa",
    title: "Easypaisa",
    description: "We’ll share Easypaisa instructions after you place your order.",
  },
];

export default function CheckoutForm({ initialPayment }: { initialPayment: PaymentMethod }) {
  const router = useRouter();
  const cart = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    getServerCartSnapshot,
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(initialPayment);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const subtotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!cart.length) {
      setError("Your bag is empty. Add a product before checking out.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const customerEmail = String(formData.get("email") ?? "").trim();
    const streetAddress = String(formData.get("address") ?? "").trim();
    const city = String(formData.get("city") ?? "").trim();
    const postalCode = String(formData.get("postalCode") ?? "").trim();
    setBusy(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: String(formData.get("customerName") ?? ""),
          email: customerEmail,
          phone: String(formData.get("phone") ?? ""),
          streetAddress,
          city,
          postalCode,
          paymentMethod,
          items: cart.map((item) => ({
            productSlug: item.id,
            quantity: item.quantity,
            optionLabel: item.optionLabel,
          })),
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Your order could not be placed.";
        throw new Error(message);
      }
      if (
        typeof result !== "object" ||
        result === null ||
        !("trackingToken" in result) ||
        typeof result.trackingToken !== "string" ||
        !/^[0-9a-f]{64}$/.test(result.trackingToken) ||
        !("orderId" in result) ||
        typeof result.orderId !== "string" ||
        !/^MB-[A-Z0-9-]+$/.test(result.orderId) ||
        !("confirmationEmailSent" in result) ||
        typeof result.confirmationEmailSent !== "boolean"
      ) {
        throw new Error("We couldn’t verify the order confirmation. Please contact MONABAH before trying again.");
      }

      try {
        window.sessionStorage.setItem(
          `monabah:order-confirmation:${result.trackingToken}`,
          JSON.stringify({
            email: customerEmail,
            sent: result.confirmationEmailSent,
          }),
        );
        window.dispatchEvent(new Event("monabah:order-confirmation"));
      } catch (storageError) {
        console.error("Could not save the order confirmation notice.", storageError);
      }

      clearCart();
      router.push(`/orders/track/${result.trackingToken}`);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Your order could not be placed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="info-page checkout-page">
      <section className="contact-heading">
        <p className="eyebrow">Almost yours</p>
        <h1>Checkout.</h1>
        <p>Share your delivery details and choose your preferred payment method.</p>
      </section>

      {!cart.length ? (
        <section className="checkout-empty">
          <h2>Your bag is empty.</h2>
          <p>Choose something lovely, then come back to finish your order.</p>
          <Link className="button button--dark" href="/#shop">Explore the collection</Link>
        </section>
      ) : (
        <form className="checkout-layout" onSubmit={submitOrder}>
          <div className="checkout-main">
            <section className="checkout-section">
              <p className="eyebrow">01 · Delivery</p>
              <h2>Your details</h2>
              <div className="checkout-fields">
                <label className="checkout-field checkout-field--full">
                  Full name
                  <input name="customerName" autoComplete="name" minLength={2} maxLength={120} required />
                </label>
                <label className="checkout-field">
                  Email address
                  <input name="email" type="email" autoComplete="email" maxLength={180} required />
                </label>
                <label className="checkout-field">
                  Phone number
                  <input name="phone" type="tel" autoComplete="tel" minLength={5} maxLength={50} required />
                </label>
                <label className="checkout-field checkout-field--full">
                  Street address
                  <textarea name="address" autoComplete="street-address" rows={3} minLength={5} maxLength={450} required />
                </label>
                <label className="checkout-field">
                  City
                  <input name="city" autoComplete="address-level2" minLength={2} maxLength={100} required />
                </label>
                <label className="checkout-field">
                  Postal code <span>Optional</span>
                  <input name="postalCode" autoComplete="postal-code" maxLength={20} />
                </label>
              </div>
            </section>

            <section className="checkout-section">
              <p className="eyebrow">02 · Payment</p>
              <h2>Choose how to pay</h2>
              <div className="payment-options">
                {paymentOptions.map((option) => (
                  <label
                    className={`payment-option ${paymentMethod === option.id ? "is-selected" : ""}`}
                    key={option.id}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.id}
                      checked={paymentMethod === option.id}
                      onChange={() => setPaymentMethod(option.id)}
                    />
                    <span>
                      <strong>{option.title}</strong>
                      <small>{option.description}</small>
                    </span>
                  </label>
                ))}
              </div>
              {paymentMethod !== "cash_on_delivery" && (
                <p className="payment-followup">
                  Your order will be recorded now. MONABAH will contact you with the transfer details.
                </p>
              )}
            </section>
          </div>

          <aside className="checkout-summary">
            <p className="eyebrow">Your order</p>
            <h2>Order summary</h2>
            <div className="checkout-summary__items">
              {cart.map((item) => (
                <div className="checkout-summary__item" key={`${item.id}-${item.optionLabel}`}>
                  <span className="checkout-summary__image">
                    <Image src={item.image} alt="" fill sizes="64px" />
                  </span>
                  <span className="checkout-summary__item-text">
                    <strong>{item.name}</strong>
                    {item.optionLabel && <small>{item.optionLabel}</small>}
                    <small>Qty {item.quantity}</small>
                  </span>
                  <span>{formatPrice(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="checkout-summary__total">
              <span>Subtotal</span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>
            <p className="checkout-summary__note">Shipping and any applicable taxes will be confirmed with your order.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button--dark checkout-button" type="submit" disabled={busy}>
              {busy ? "Placing your order…" : "Confirm order"}
            </button>
            <Link className="checkout-back-link" href="/#shop">Continue shopping</Link>
          </aside>
        </form>
      )}
    </main>
  );
}
