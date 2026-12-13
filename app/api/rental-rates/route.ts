import { getDholProductsByIds } from "@/lib/dhol-product-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const ids = ["single-ivory", "double-mixed", "mirror-festival"];
  const headers = { "Cache-Control": "no-store" };
  // Until inventory responds, the storefront offers an itemized inquiry.
  // Never send an unverified setup to the payment page.
  const fallback = () => Response.json({}, { headers });
  if (!process.env.STRIPE_SECRET_KEY) return fallback();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const products = await Promise.race([
      getDholProductsByIds(ids),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 3200);
      }),
    ]);
    if (!products) return fallback();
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
    return fallback();
  } finally {
    if (timer) clearTimeout(timer);
  }
}
