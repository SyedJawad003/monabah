import "server-only";
import { productPresentation, type Product } from "./store-catalog";

const uploadedImagePattern =
  /^\/api\/uploads\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg|webp))$/;
const staticImagePattern = /^\/products\/[a-z0-9-]+\.(?:svg|webp)$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function cmsApiUrl(path: string) {
  const configuredUrl = process.env.CMS_API_URL;
  if (!configuredUrl) {
    throw new Error("CMS_API_URL is not configured for the storefront.");
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(configuredUrl);
  } catch (error) {
    throw new Error("CMS_API_URL must be an absolute HTTP or HTTPS URL.", { cause: error });
  }

  if (
    (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") ||
    baseUrl.username ||
    baseUrl.password ||
    baseUrl.pathname !== "/" ||
    baseUrl.search ||
    baseUrl.hash
  ) {
    throw new Error("CMS_API_URL must be an HTTP or HTTPS origin without credentials or a path.");
  }

  return new URL(path, baseUrl.origin);
}

function parseProduct(value: unknown): Product {
  if (!isRecord(value)) throw new Error("The CMS returned an invalid product record.");

  const { slug, name, category, description, priceCents, imageUrl, stock, inStock } = value;
  if (
    typeof slug !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    typeof name !== "string" ||
    !name.trim() ||
    (category !== "Bags" && category !== "Hoodies") ||
    typeof description !== "string" ||
    !Number.isSafeInteger(priceCents) ||
    Number(priceCents) < 0 ||
    typeof imageUrl !== "string" ||
    typeof stock !== "number" ||
    !Number.isSafeInteger(stock) ||
    stock < 0 ||
    typeof inStock !== "boolean" ||
    inStock !== (stock > 0)
  ) {
    throw new Error("The CMS returned a product with invalid storefront data.");
  }

  const uploadMatch = uploadedImagePattern.exec(imageUrl);
  const image = uploadMatch
    ? `/api/catalog/images/${uploadMatch[1]}`
    : staticImagePattern.test(imageUrl)
      ? imageUrl
      : null;
  if (!image) throw new Error(`The CMS returned an unsupported image for product "${slug}".`);

  const presentation = Object.prototype.hasOwnProperty.call(productPresentation, slug)
    ? productPresentation[slug]
    : undefined;
  const productCategory = category;

  return {
    id: slug,
    name,
    category: productCategory,
    description,
    price: Number(priceCents) / 100,
    image,
    stock,
    imageAlt: presentation?.imageAlt ?? `${name} ${productCategory.toLowerCase()} product`,
    ...(presentation?.gallery ? { gallery: presentation.gallery } : {}),
    ...(presentation?.badge ? { badge: presentation.badge } : {}),
    details: presentation?.details ?? [
      `Designed for everyday ${productCategory.toLowerCase()} use`,
      description || "Thoughtfully made for daily life",
      "Finished with considered details",
    ],
    colors: presentation?.colors ?? [
      productCategory === "Hoodies"
        ? { name: "Everyday", value: "#292824" }
        : { name: "Natural", value: "#c6b392" },
    ],
    inStock,
  };
}

export async function getStorefrontProducts(): Promise<Product[]> {
  let response: Response;
  try {
    response = await fetch(cmsApiUrl("/api/storefront/products"), { cache: "no-store" });
  } catch (error) {
    throw new Error(
      "Could not reach the MONABAH CMS catalog. Check CMS_API_URL and ensure the CMS is running.",
      { cause: error },
    );
  }

  if (!response.ok) {
    throw new Error(`The MONABAH CMS catalog request failed with status ${response.status}.`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    throw new Error("The MONABAH CMS returned an invalid catalog response.", { cause: error });
  }

  if (!isRecord(payload) || !Array.isArray(payload.products)) {
    throw new Error("The MONABAH CMS catalog response has an invalid shape.");
  }

  return payload.products.map(parseProduct);
}

export async function getStorefrontProduct(slug: string) {
  const products = await getStorefrontProducts();
  return products.find((product) => product.id === slug);
}
