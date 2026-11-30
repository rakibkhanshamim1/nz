import dbConnect from "@/db/connect/dbConnect";
import Category from "@/db/models/Category";
import Product from "@/db/models/Product";
import { publishedProductFilter } from "@/db/utils/productVisibility";
import { ok, route } from "../_lib/http";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await dbConnect();
  const [categories, counts, saleCount] = await Promise.all([
    Category.find({ isActive: true }).sort({ order: 1, createdAt: -1 }).lean(),
    Product.aggregate<{ _id: string; count: number }>([
      { $match: publishedProductFilter() },
      { $group: { _id: "$category", count: { $sum: 1 } } },
    ]),
    Product.countDocuments({ ...publishedProductFilter(), discount: { $gt: 0 } }),
  ]);
  const countOf = new Map(counts.map((c) => [c._id, c.count]));

  return ok({
    categories: categories.map((c) => ({
      id: String(c._id),
      name: c.name,
      slug: c.slug,
      label: c.label ?? "",
      filter: c.filter,
      count: countOf.get(c.filter) ?? 0,
    })),
    saleCount,
  });
});
