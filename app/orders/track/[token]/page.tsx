import { Suspense } from "react";
import OrderTracking from "./order-tracking";

type TrackingPageProps = {
  params: Promise<{ token: string }>;
};

export default function TrackingPage({ params }: TrackingPageProps) {
  return (
    <Suspense fallback={<main className="tracking-page"><p>Loading order tracking…</p></main>}>
      <TrackingPageContent params={params} />
    </Suspense>
  );
}

async function TrackingPageContent({ params }: TrackingPageProps) {
  const { token } = await params;
  return <OrderTracking token={token} />;
}
