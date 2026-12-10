import { connection } from "next/server";
import { cmsApiUrl } from "@/app/store-data";

const imageFilenamePattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg|webp)$/;
const contentTypes = new Set(["image/png", "image/jpeg", "image/webp"]);

type RouteContext = { params: Promise<{ filename: string }> };

export async function GET(_request: Request, context: RouteContext) {
  await connection();
  const { filename } = await context.params;
  if (!imageFilenamePattern.test(filename)) {
    return new Response(null, { status: 404 });
  }

  const upstream = await fetch(
    cmsApiUrl(`/api/storefront/images/${encodeURIComponent(filename)}`),
    { cache: "no-store" },
  );
  if (upstream.status === 404) return new Response(null, { status: 404 });
  if (!upstream.ok) {
    throw new Error(`The CMS image request failed with status ${upstream.status}.`);
  }

  const contentType = upstream.headers.get("content-type");
  if (!contentType || !contentTypes.has(contentType)) {
    throw new Error("The CMS returned an unsupported product image type.");
  }

  return new Response(await upstream.arrayBuffer(), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
