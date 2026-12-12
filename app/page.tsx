import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Storefront from "./storefront";
import { getStorefrontCollections, getStorefrontProducts } from "./store-data";
import Loading from "./loading";

export const metadata: Metadata = {
  title: "MONABAH — Everyday bags",
  description:
    "Shop thoughtful everyday bags from MONABAH. Hoodies are coming soon.",
  openGraph: {
    title: "MONABAH — Everyday bags",
    description:
      "Thoughtful everyday bags from MONABAH. Hoodies are coming soon.",
    type: "website",
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  name: "MONABAH",
  description:
    "Thoughtful everyday bags from MONABAH. Hoodies are coming soon.",
  url: "https://monabah.com",
  brand: {
    "@type": "Brand",
    name: "MONABAH",
  },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <Suspense fallback={<Loading />}>
        <StorefrontContent />
      </Suspense>
    </>
  );
}

async function StorefrontContent() {
  await connection();
  const [products, collections] = await Promise.all([
    getStorefrontProducts(),
    getStorefrontCollections(),
  ]);
  return <Storefront products={products} collections={collections} />;
}
