import { getDholProductsByIds } from "@/lib/dhol-product-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const ids = ["single-ivory", "double-mixed", "mirror-festival"];
  const headers = { "Cache-Control": "no-store" };
  try {
    const products = await getDholProductsByIds(ids);
    return Response.json(
      Object.fromEntries(
        products.map(({ id, unitAmount, inventoryCount }) => [
          id,
          { price: unitAmount, available: inventoryCount > 0 },
        ]),
      ),
      { headers },
    );
  } catch {
    return Response.json({ error: "Rates unavailable" }, { status: 503, headers });
  }
}
