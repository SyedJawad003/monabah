import type { Metadata } from "next";
import { Suspense } from "react";
import CheckoutForm from "./checkout-form";
import SitePageLayout from "../site-page-layout";
import { paymentMethods, type PaymentMethod } from "../store-catalog";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Enter your delivery details and choose how to pay for your MONABAH order.",
};

type CheckoutPageProps = {
  searchParams: Promise<{ payment?: string | string[] }>;
};

function isPaymentMethod(value: string | undefined): value is PaymentMethod {
  return paymentMethods.some((method) => method === value);
}

export default function CheckoutPage({ searchParams }: CheckoutPageProps) {
  return (
    <SitePageLayout>
      <Suspense fallback={<main className="checkout-empty">Loading checkout…</main>}>
        <CheckoutContent searchParams={searchParams} />
      </Suspense>
    </SitePageLayout>
  );
}

async function CheckoutContent({ searchParams }: CheckoutPageProps) {
  const { payment } = await searchParams;
  const requestedPayment = typeof payment === "string" ? payment : undefined;
  const initialPayment = isPaymentMethod(requestedPayment) ? requestedPayment : "cash_on_delivery";
  return <CheckoutForm initialPayment={initialPayment} />;
}
