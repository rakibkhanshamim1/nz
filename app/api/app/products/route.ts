import { NextRequest } from "next/server";
import dbConnect from "@/db/connect/dbConnect";
import Product from "@/db/models/Product";
import { publishedProductFilter } from "@/db/utils/productVisibility";
import { PRODUCT_CARD_FIELDS, productCard } from "../_lib/serialize";
import { escapeRegex, ok, route } from "../_lib/http";

export const dynamic = "force-dynamic";

const SORTS: Record<string, Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { salePrice: 1, _id: -1 },
  price_desc: { salePrice: -1, _id: -1 },
  discount: { discount: -1, _id: -1 },
};

export const GET = route(async (req: NextRequest) => {
  const q = req.nextUrl.searchParams;
  const page = Math.max(1, Math.floor(Number(q.get("page")) || 1));
  const limit = Math.min(40, Math.max(4, Math.floor(Number(q.get("limit")) || 20)));
  const category = q.get("category");
  const search = q.get("search")?.trim().slice(0, 80);
  const slugs = q.get("slugs");

  await dbConnect();

  const filter: Record<string, unknown> = { ...publishedProductFilter() };
  if (category) filter.category = category;
  if (slugs) filter.slug = { $in: slugs.split(",").slice(0, 40) };
  if (q.get("sale") === "1") filter.discount = { $gt: 0 };
  if (q.get("inStock") === "1") filter.stock = { $gt: 0 };
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: "i" };
    filter.$or = [{ name: rx }, { category: rx }];
  }

  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort(SORTS[q.get("sort") ?? ""] ?? SORTS.newest)
      .skip((page - 1) * limit)
      .limit(limit)
      .select(PRODUCT_CARD_FIELDS)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return ok({ products: products.map(productCard), total, page, pages: Math.ceil(total / limit) });
});
