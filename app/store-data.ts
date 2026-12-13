import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { neon, Pool, type PoolClient } from "@neondatabase/serverless";
import {
  paymentMethods,
  productPresentation,
  type Category,
  type PaymentMethod,
  type Product,
} from "./store-catalog";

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

export type CustomerOrderInput = {
  fullName: string;
  email: string;
  phone: string;
  streetAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  items: { productSlug: string; quantity: number; optionLabel: string }[];
};

export type SavedCustomerOrder = {
  orderId: string;
  trackingToken: string;
  fullName: string;
  email: string;
  streetAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  createdAt: string;
  subtotalCents: number;
  totalCents: number;
  items: {
    name: string;
    variant: string;
    quantity: number;
    unitPriceCents: number;
  }[];
};

export class OrderSubmissionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "OrderSubmissionError";
  }
}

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

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return paymentMethods.some((method) => method === value);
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

export async function createCustomerOrder(
  input: CustomerOrderInput,
): Promise<SavedCustomerOrder> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not configured for the storefront.");

  const pool = new Pool({ connectionString: databaseUrl });
  let client: PoolClient | undefined;
  let transactionStarted = false;
  try {
    client = await pool.connect();
    await client.query(`
      ALTER TABLE orders
      ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'cash_on_delivery'
      CHECK (payment_method IN ('cash_on_delivery', 'bank_transfer', 'easypaisa'))
    `);
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_token_hash TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipped_at TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivered_at TEXT");
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS orders_tracking_token_hash
      ON orders(tracking_token_hash)
      WHERE tracking_token_hash IS NOT NULL
    `);
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS full_name TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS street_address TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS city TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS postal_code TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS total_cents BIGINT");
    await client.query("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_slug TEXT NOT NULL DEFAULT ''");
    await client.query("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS option_label TEXT NOT NULL DEFAULT ''");
    await client.query("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0");
    await client.query("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT ''");
    await client.query("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS variant TEXT NOT NULL DEFAULT ''");
    await client.query("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS price_cents BIGINT");
    await client.query("BEGIN");
    transactionStarted = true;

    const slugs = [...new Set(input.items.map((item) => item.productSlug))];
    const productResult = await client.query(
      `SELECT id, slug, name, sku, price_cents, stock
       FROM products
       WHERE slug = ANY($1::text[]) AND status = 'active'
       ORDER BY slug
       FOR UPDATE`,
      [slugs],
    );
    if (productResult.rows.length !== slugs.length) {
      throw new OrderSubmissionError("One or more products are no longer available.", 409);
    }

    const products = new Map(
      productResult.rows.map((row) => {
        const priceCents = databaseInteger(row.price_cents, "price_cents");
        const stock = databaseInteger(row.stock, "stock");
        if (
          typeof row.id !== "string" ||
          typeof row.slug !== "string" ||
          typeof row.name !== "string" ||
          typeof row.sku !== "string" ||
          priceCents < 0 ||
          stock < 0
        ) {
          throw new Error("The storefront database returned an invalid product for checkout.");
        }
        return [row.slug, { id: row.id, slug: row.slug, name: row.name, sku: row.sku, priceCents, stock }] as const;
      }),
    );

    const quantities = new Map<string, number>();
    let subtotalCents = 0;
    for (const item of input.items) {
      quantities.set(
        item.productSlug,
        (quantities.get(item.productSlug) ?? 0) + Number(item.quantity),
      );
      const product = products.get(item.productSlug);
      if (!product) throw new OrderSubmissionError("A product is no longer available.", 409);
      subtotalCents += product.priceCents * Number(item.quantity);
    }
    for (const [slug, quantity] of quantities) {
      const product = products.get(slug);
      if (!product || product.stock < quantity) {
        throw new OrderSubmissionError(
          `${product?.name ?? "A product"} no longer has enough stock.`,
          409,
        );
      }
    }
    if (!Number.isSafeInteger(subtotalCents)) {
      throw new OrderSubmissionError("The order total is outside the supported range.", 400);
    }

    const timestamp = new Date().toISOString();
    const orderId = `MB-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const trackingToken = randomBytes(32).toString("hex");
    const trackingTokenHash = createHash("sha256").update(trackingToken).digest("hex");
    const shippingAddress = [input.streetAddress, input.city, input.postalCode].filter(Boolean).join(", ");
    await client.query(
      `INSERT INTO orders
        (id, customer_name, full_name, email, phone, shipping_address, street_address, city, postal_code,
         status, subtotal_cents, total_cents, payment_method, tracking_token_hash, created_at, updated_at)
       VALUES ($1, $2, $2, $3, $4, $5, $6, $7, $8, 'processing', $9::bigint, $10::bigint, $11, $12, $13, $14)`,
      [
        orderId,
        input.fullName,
        input.email,
        input.phone,
        shippingAddress,
        input.streetAddress,
        input.city,
        input.postalCode,
        Number(subtotalCents),
        Number(subtotalCents),
        input.paymentMethod,
        trackingTokenHash,
        timestamp,
        timestamp,
      ],
    );

    const orderItems = input.items.map((item) => {
      const product = products.get(item.productSlug);
      if (!product) throw new OrderSubmissionError("A product is no longer available.", 409);
      return {
        name: product.name,
        variant: item.optionLabel,
        quantity: Number(item.quantity),
        unitPriceCents: product.priceCents,
      };
    });

    for (const [index, item] of input.items.entries()) {
      const product = products.get(item.productSlug);
      if (!product) throw new OrderSubmissionError("A product is no longer available.", 409);
      await client.query(
        `INSERT INTO order_items
          (id, order_id, product_id, product_slug, product_name, name, sku, option_label, variant,
           quantity, unit_price_cents, price_cents, sort_order)
         VALUES ($1, $2, $3, $4, $5, $5, $6, $7, $7, $8::integer, $9::bigint, $9::bigint, $10::integer)`,
        [
          randomUUID(),
          orderId,
          product.id,
          product.slug,
          product.name,
          product.sku,
          item.optionLabel,
          Number(item.quantity),
          Number(product.priceCents),
          Number(index),
        ],
      );
    }

    for (const [slug, quantity] of quantities) {
      const product = products.get(slug);
      if (!product) throw new OrderSubmissionError("A product is no longer available.", 409);
      await client.query(
        "UPDATE products SET stock = stock - $1::integer, updated_at = $2 WHERE id = $3",
        [Number(quantity), timestamp, product.id],
      );
      await client.query(
        `INSERT INTO inventory_movements
          (id, product_id, product_name, adjustment, reason, created_at)
         VALUES ($1, $2, $3, $4::integer, $5, $6)`,
        [
          randomUUID(),
          product.id,
          product.name,
          Number(-quantity),
          `Order ${orderId}`,
          timestamp,
        ],
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;
    return {
      orderId,
      trackingToken,
      fullName: input.fullName,
      email: input.email,
      streetAddress: input.streetAddress,
      city: input.city,
      postalCode: input.postalCode,
      paymentMethod: input.paymentMethod,
      createdAt: timestamp,
      subtotalCents,
      totalCents: subtotalCents,
      items: orderItems,
    };
  } catch (error) {
    if (transactionStarted && client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Storefront order rollback failed:", rollbackError);
      }
    }
    throw error;
  } finally {
    client?.release();
    await pool.end();
  }
}

export async function getTrackedOrder(token: string): Promise<StorefrontOrder | null> {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const sql = getDatabase();
  const rows = await sql`
    SELECT o.id, o.status, o.subtotal_cents, o.payment_method, o.created_at,
           COALESCE(o.total_cents, o.subtotal_cents) AS total_cents,
           o.shipped_at, o.delivered_at, o.tracking_number,
           i.product_name, i.sku, i.option_label, i.quantity, i.unit_price_cents
    FROM orders o
    JOIN order_items i ON i.order_id = o.id
    WHERE o.tracking_token_hash = ${tokenHash}
    ORDER BY i.sort_order, i.id
  `;
  const orderRow = rows[0];
  if (!orderRow) return null;
  if (
    !isRecord(orderRow) ||
    typeof orderRow.id !== "string" ||
    !isOrderStatus(orderRow.status) ||
    !isPaymentMethod(orderRow.payment_method) ||
    typeof orderRow.created_at !== "string"
  ) {
    throw new Error("The storefront database returned an invalid tracked order.");
  }

  return {
    id: orderRow.id,
    status: orderRow.status,
    subtotalCents: databaseInteger(orderRow.subtotal_cents, "subtotal_cents"),
    totalCents: databaseInteger(orderRow.total_cents, "total_cents"),
    createdAt: orderRow.created_at,
    shippedAt: typeof orderRow.shipped_at === "string" ? orderRow.shipped_at : null,
    deliveredAt: typeof orderRow.delivered_at === "string" ? orderRow.delivered_at : null,
    trackingNumber: typeof orderRow.tracking_number === "string" ? orderRow.tracking_number : null,
    paymentMethod: orderRow.payment_method,
    items: rows.map((row) => {
      if (
        !isRecord(row) ||
        typeof row.product_name !== "string" ||
        typeof row.sku !== "string" ||
        typeof row.option_label !== "string"
      ) {
        throw new Error("The storefront database returned an invalid tracked order item.");
      }
      return {
        name: row.product_name,
        sku: row.sku,
        optionLabel: row.option_label,
        quantity: databaseInteger(row.quantity, "quantity"),
        unitPriceCents: databaseInteger(row.unit_price_cents, "unit_price_cents"),
      };
    }),
  };
}
