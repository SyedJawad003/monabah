import { connection } from "next/server";
import { getStorefrontImageUrl } from "@/app/store-data";

const imageFilenamePattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg|webp)$/;

type RouteContext = { params: Promise<{ filename: string }> };

export async function GET(_request: Request, context: RouteContext) {
  await connection();
  const { filename } = await context.params;
  if (!imageFilenamePattern.test(filename)) {
    return new Response(null, { status: 404 });
  }

  const imageUrl = await getStorefrontImageUrl(filename);
  if (!imageUrl) return new Response(null, { status: 404 });

  return new Response(null, {
    status: 307,
    headers: {
      Location: imageUrl,
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
    },
  });
}
