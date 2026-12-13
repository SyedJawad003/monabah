export type Category = "Bags" | "Hoodies";
export const paymentMethods = ["cash_on_delivery", "bank_transfer", "easypaisa"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export type Product = {
  id: string;
  name: string;
  category: Category;
  description: string;
  price: number;
  image: string;
  imageAlt: string;
  gallery?: { image: string; imageAlt: string }[];
  badge?: string;
  details: string[];
  colors: { name: string; value: string }[];
  stock: number;
  inStock: boolean;
};

export const FREE_SHIPPING_THRESHOLD = 10_000;

export const productPresentation: Record<
  string,
  Pick<Product, "imageAlt" | "badge" | "gallery" | "details" | "colors">
> = {
  "amara-bow-tote": {
    imageAlt: "Ivory top-handle bag with a bow and hanging charm",
    badge: "New arrival",
    details: ["Soft ivory finish with a structured silhouette", "Sculpted top handle and bow accent", "Finished with a playful hanging charm"],
    colors: [{ name: "Ivory", value: "#eee9df" }],
  },
  "noir-check-satchel": {
    imageAlt: "Black and cream check-patterned satchel with a chain detail",
    details: ["Compact, structured silhouette", "Bold black-and-cream check pattern", "Polished gold-tone accents"],
    colors: [{ name: "Noir check", value: "#292824" }],
  },
  "pastel-arc-bag": {
    imageAlt: "Pastel mini bags in blush, lilac, and warm beige",
    details: ["Playful mini-bag silhouette", "Shown in blush, lilac, and warm beige", "Rounded handles with polished hardware"],
    colors: [{ name: "Pastel mix", value: "#d8bacb" }],
  },
  "colette-bow-bag": {
    imageAlt: "Structured top-handle bag with a bow detail, shown in several colors",
    details: ["Graceful, structured top-handle shape", "Sculpted bow detail", "Shown in versatile neutral and berry tones"],
    colors: [{ name: "Berry", value: "#8f283f" }],
  },
  "ribbon-hobo-bag": {
    imageAlt: "Relaxed shoulder bag with a ribbon accent, shown in several colors",
    details: ["Relaxed, gently curved silhouette", "Signature ribbon accent and polished hardware", "Shown in classic and statement colors"],
    colors: [{ name: "Classic", value: "#c74b45" }],
  },
  "quilted-charm-bag": {
    imageAlt: "Blue quilted top-handle bag with a plush charm",
    gallery: [{
      image: "/products/mb-6-1.webp",
      imageAlt: "Detail view of the blue quilted bag and its plush charm",
    }],
    details: ["Structured quilted silhouette in blue", "Top handles with a long shoulder strap", "Finished with a playful plush charm"],
    colors: [{ name: "Blue", value: "#8fa9d8" }],
  },
};

export function formatPrice(price: number) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    currencyDisplay: "code",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(price);
}

export function formatPriceFromCents(cents: number) {
  return formatPrice(cents / 100);
}
