import "server-only";
import { neon } from "@neondatabase/serverless";
import { productPresentation, type Category, type Product } from "./store-catalog";

const uploadedImagePattern =
  /^\/api\/uploads\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg|webp))$/;
const publicBlobImagePattern =
  /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg|webp))$/i;
const staticImagePattern = /^\/products\/[a-z0-9-]+\.(?:svg|webp)$/;
const imageFilenamePattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg|webp)$/;

type DatabaseRecord = Record<string, unknown>;

const orderStatuses = ["processing", "shipped", "delivered", "cancelled"] as const;
type OrderStatus = (typeof orderStatuses)[number];

function isOrderStatus(value: unknown): value is OrderStatus {
  return orderStatuses.some((status) => status === value);
}

export type StorefrontOrder = {
  id: string;
  status: OrderStatus;
  subtotalCents: number;
  createdAt: string;
  items: {
    name: string;
    sku: string;
    quantity: number;
    unitPriceCents: number;
  }[];
};

function isRecord(value: unknown): value is DatabaseRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getDatabase() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not configured for the storefront.");
  }
  return neon(databaseUrl);
}

function databaseInteger(value: unknown, field: string) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`The storefront database returned an invalid ${field} value.`);
  }
  return parsed;
}

function parseProduct(value: unknown): Product {
  if (!isRecord(value)) throw new Error("The storefront database returned an invalid product record.");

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
    throw new Error("The storefront database returned a product with invalid storefront data.");
  }

  const uploadMatch = uploadedImagePattern.exec(imageUrl);
  const blobMatch = publicBlobImagePattern.exec(imageUrl);
  const image = uploadMatch
    ? `/api/catalog/images/${uploadMatch[1]}`
    : blobMatch
      ? `/api/catalog/images/${blobMatch[1]}`
      : staticImagePattern.test(imageUrl)
        ? imageUrl
        : null;
  if (!image) throw new Error(`The storefront database returned an unsupported image for product "${slug}".`);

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

function parseProductRow(value: unknown): Product {
  if (!isRecord(value)) throw new Error("The storefront database returned an invalid product record.");
  const stock = databaseInteger(value.stock, "stock");
  return parseProduct({
    slug: value.slug,
    name: value.name,
    category: value.category,
    description: value.description,
    priceCents: databaseInteger(value.price_cents, "price_cents"),
    imageUrl: value.image_url,
    stock,
    inStock: stock > 0,
  });
}

export async function getStorefrontProducts(): Promise<Product[]> {
  const sql = getDatabase();
  const rows = await sql`
    SELECT slug, name, category, description, price_cents, image_url, stock
    FROM products
    WHERE status = 'active' AND category = 'Bags'
    ORDER BY sku
  `;
  return rows.map(parseProductRow);
}

export async function getStorefrontCollections(): Promise<Category[]> {
  const sql = getDatabase();
  const rows = await sql`
    SELECT DISTINCT category
    FROM products
    WHERE status = 'active'
    ORDER BY category
  `;
  return rows.map((row) => {
    if (!isRecord(row) || (row.category !== "Bags" && row.category !== "Hoodies")) {
      throw new Error("The storefront database returned an invalid collection category.");
    }
    return row.category;
  });
}

export async function getStorefrontProduct(slug: string) {
  const products = await getStorefrontProducts();
  return products.find((product) => product.id === slug);
}

export async function getStorefrontImageUrl(filename: string): Promise<string | null> {
  if (!imageFilenamePattern.test(filename)) return null;

  const sql = getDatabase();
  const rows = await sql`
    SELECT image_url
    FROM products
    WHERE status = 'active' AND image_url LIKE ${`%/${filename}`}
    ORDER BY updated_at DESC
    LIMIT 1
  `;
  const imageUrl = rows[0]?.image_url;
  if (typeof imageUrl !== "string" || publicBlobImagePattern.exec(imageUrl)?.[1] !== filename) {
    return null;
  }
  return imageUrl;
}

export async function getStorefrontOrder(id: string): Promise<StorefrontOrder | null> {
  const sql = getDatabase();
  const orders = await sql`
    SELECT id, status, subtotal_cents, created_at
    FROM orders
    WHERE id = ${id}
    LIMIT 1
  `;
  const row = orders[0];
  if (!row) return null;
  if (
    !isRecord(row) ||
    typeof row.id !== "string" ||
    !isOrderStatus(row.status) ||
    typeof row.created_at !== "string"
  ) {
    throw new Error("The storefront database returned an invalid order record.");
  }

  const items = await sql`
    SELECT product_name, sku, quantity, unit_price_cents
    FROM order_items
    WHERE order_id = ${id}
    ORDER BY sort_order, id
  `;

  return {
    id: row.id,
    status: row.status,
    subtotalCents: databaseInteger(row.subtotal_cents, "subtotal_cents"),
    createdAt: row.created_at,
    items: items.map((item) => {
      if (!isRecord(item) || typeof item.product_name !== "string" || typeof item.sku !== "string") {
        throw new Error("The storefront database returned an invalid order item.");
      }
      return {
        name: item.product_name,
        sku: item.sku,
        quantity: databaseInteger(item.quantity, "quantity"),
        unitPriceCents: databaseInteger(item.unit_price_cents, "unit_price_cents"),
      };
    }),
  };
}
