import { connection } from "next/server";
import { getTrackedOrder } from "@/app/store-data";

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(_request: Request, context: RouteContext) {
  await connection();
  const { token } = await context.params;
  const order = await getTrackedOrder(token);
  if (!order) return Response.json({ error: "This tracking link is invalid or expired." }, { status: 404 });

  return Response.json(order, {
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
