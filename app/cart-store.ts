import type { Product } from "./store-catalog";

export type CartLine = Product & { quantity: number; optionLabel: string };
type StoredProduct = Omit<Product, "inStock"> & { inStock?: boolean };

const cartStorageKey = "monabah-cart";
const emptyCart: CartLine[] = [];
let cachedCart: CartLine[] = [];
let cartLoaded = false;
const cartListeners = new Set<() => void>();

function readCart(): CartLine[] {
  try {
    const saved = window.localStorage.getItem(cartStorageKey);
    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];

    return parsed.flatMap((entry): CartLine[] => {
      if (
        !isRecord(entry) ||
        !isStoredProduct(entry) ||
        typeof entry.quantity !== "number" ||
        !Number.isInteger(entry.quantity) ||
        entry.quantity < 1 ||
        entry.quantity > 99 ||
        entry.quantity > entry.stock
      ) {
        return [];
      }

      const optionLabel =
        "optionLabel" in entry && typeof entry.optionLabel === "string"
          ? entry.optionLabel
          : "";
      return [{
        ...entry,
        inStock: entry.inStock !== false,
        quantity: entry.quantity,
        optionLabel,
      }];
    });
  } catch (error) {
    console.error("Could not restore the saved MONABAH cart.", error);
    return [];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStoredProduct(value: Record<string, unknown>): value is Record<string, unknown> & StoredProduct {
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.category === "Bags" || value.category === "Hoodies") &&
    typeof value.description === "string" &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    value.price >= 0 &&
    typeof value.stock === "number" &&
    Number.isSafeInteger(value.stock) &&
    value.stock >= 0 &&
    typeof value.image === "string" &&
    /^\/(?:products\/[a-z0-9-]+\.(?:svg|webp)|api\/catalog\/images\/[0-9a-f-]+\.(?:png|jpg|webp))$/.test(value.image) &&
    typeof value.imageAlt === "string" &&
    (!("gallery" in value) ||
      (Array.isArray(value.gallery) &&
        value.gallery.every(
          (image) =>
            isRecord(image) &&
            typeof image.image === "string" &&
            /^\/products\/[a-z0-9-]+\.webp$/.test(image.image) &&
            typeof image.imageAlt === "string",
        ))) &&
    (!("badge" in value) || typeof value.badge === "string") &&
    Array.isArray(value.details) &&
    value.details.every((detail) => typeof detail === "string") &&
    Array.isArray(value.colors) &&
    value.colors.every(
      (color) =>
        isRecord(color) &&
        typeof color.name === "string" &&
        typeof color.value === "string",
    ) &&
    (!("inStock" in value) || typeof value.inStock === "boolean")
  );
}

export function getCartSnapshot(): CartLine[] {
  if (typeof window === "undefined") return emptyCart;
  if (!cartLoaded) {
    cachedCart = readCart();
    cartLoaded = true;
  }
  return cachedCart;
}

export function getServerCartSnapshot() {
  return emptyCart;
}

export function subscribeToCart(listener: () => void) {
  cartListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== cartStorageKey && event.key !== null) return;
    cartLoaded = false;
    cartListeners.forEach((notify) => notify());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    cartListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function updateCartStore(updater: (current: CartLine[]) => CartLine[]) {
  const next = updater(getCartSnapshot());
  cachedCart = next;
  cartLoaded = true;
  try {
    window.localStorage.setItem(cartStorageKey, JSON.stringify(next));
  } catch (error) {
    console.error("Could not save the MONABAH cart.", error);
  }
  cartListeners.forEach((notify) => notify());
}

export function addToCart(product: Product, optionLabel = "", quantity = 1) {
  if (
    !product.inStock ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 99 ||
    quantity > product.stock
  ) return false;
  const currentCart = getCartSnapshot();
  const productQuantity = currentCart
    .filter((item) => item.id === product.id)
    .reduce((total, item) => total + item.quantity, 0);
  if (productQuantity + quantity > Math.min(99, product.stock)) return false;

  updateCartStore((current) => {
    const line = current.find(
      (item) => item.id === product.id && item.optionLabel === optionLabel,
    );
    if (line) {
      return current.map((item) =>
        item.id === product.id && item.optionLabel === optionLabel
          ? { ...item, quantity: item.quantity + quantity }
          : item,
      );
    }
    return [...current, { ...product, quantity, optionLabel }];
  });
  return true;
}

export function reconcileCartProducts(products: Product[]) {
  const current = getCartSnapshot();
  const latestProducts = new Map(products.map((product) => [product.id, product]));
  const remainingStock = new Map(products.map((product) => [product.id, product.stock]));
  const next = current.flatMap((item) => {
    const product = latestProducts.get(item.id);
    const remaining = remainingStock.get(item.id);
    if (!product?.inStock || remaining === undefined || remaining < 1) return [];
    const quantity = Math.min(item.quantity, remaining);
    remainingStock.set(item.id, remaining - quantity);
    return [{ ...product, quantity, optionLabel: item.optionLabel }];
  });

  if (JSON.stringify(current) !== JSON.stringify(next)) {
    updateCartStore(() => next);
  }
}

export function updateCartQuantity(
  id: string,
  optionLabel: string,
  change: number,
) {
  updateCartStore((current) => {
    const otherVariantQuantity = current
      .filter((item) => item.id === id && item.optionLabel !== optionLabel)
      .reduce((total, item) => total + item.quantity, 0);
    return current
      .map((item) =>
        item.id === id && item.optionLabel === optionLabel
          ? {
              ...item,
              quantity: Math.min(
                99,
                Math.max(0, item.stock - otherVariantQuantity),
                item.quantity + change,
              ),
            }
          : item,
      )
      .filter((item) => item.quantity > 0);
  });
}

export function clearCart() {
  updateCartStore(() => []);
}
