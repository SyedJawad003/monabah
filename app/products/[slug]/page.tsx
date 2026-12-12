import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import ProductDetail from "./product-detail";
import { getStorefrontProduct, getStorefrontProducts } from "../../store-data";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getStorefrontProduct(slug);
  if (!product) return { title: "Piece not found" };

  return {
    title: product.name,
    description: `${product.description} Shop ${product.name} at MONABAH.`,
    openGraph: {
      title: `${product.name} | MONABAH`,
      description: product.description,
      images: [product.image],
    },
  };
}

export default function ProductPage({ params }: ProductPageProps) {
  return (
    <Suspense fallback={<ProductLoading />}>
      <ProductPageContent params={params} />
    </Suspense>
  );
}

async function ProductPageContent({ params }: ProductPageProps) {
  await connection();
  const { slug } = await params;
  const products = await getStorefrontProducts();
  const product = products.find((item) => item.id === slug);
  if (!product) notFound();

  return <ProductDetail product={product} products={products} />;
}

function ProductLoading() {
  return (
    <main className="product-loading" role="status" aria-label="Loading product">
      <div />
      <div>
        <span />
        <span />
        <span />
      </div>
    </main>
  );
}
