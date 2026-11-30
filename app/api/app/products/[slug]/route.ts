import { NextRequest } from "next/server";
import { getProductBySlug, getProductReviews, getRelatedProducts } from "@/db/actions/getProductBySlugAction";
import { sanitizeRichText } from "@/db/utils/sanitizeHtml";
import { fail, ok, route } from "../../_lib/http";

export const dynamic = "force-dynamic";

// Same readers the website's product page uses, so sizes, stock and visibility match exactly
export const GET = route(async (_req: NextRequest, { params }: { params: { slug: string } }) => {
  const product = await getProductBySlug(params.slug);
  if (!product) return fail("পণ্যটি পাওয়া যায়নি", 404);

  const [{ reviews, summary }, related] = await Promise.all([
    getProductReviews(product._id),
    getRelatedProducts(product._id, product.categoryId, 6),
  ]);

  return ok({
    ...product,
    descriptionHtml: product.descriptionHtml ? sanitizeRichText(product.descriptionHtml) : "",
    reviews,
    reviewSummary: summary,
    related: related.map((r) => ({ ...r, image: r.images[0] ?? "" })),
  });
});
