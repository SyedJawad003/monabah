import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getStorefrontProducts } from "./store-data";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const products = await getStorefrontProducts();
  return [
    {
      url: "https://monabah.com",
      changeFrequency: "weekly",
      priority: 1,
    },
    ...products.map((product) => ({
      url: `https://monabah.com/products/${product.id}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
