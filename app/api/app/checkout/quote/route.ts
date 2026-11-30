import { NextRequest } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/db/connect/dbConnect";
import Product from "@/db/models/Product";
import { publishedProductFilter } from "@/db/utils/productVisibility";
import { getEvents } from "@/db/events.server";
import { isEventLive } from "@/db/events";
import { amountToEventFreeDelivery, priceWithEvents } from "@/db/eventPricing";
import { amountToFreeDelivery, deliveryChargeFor } from "@/db/settings";
import { getStoreSettings } from "@/db/settings.server";
import { validateCoupon } from "@/db/actions/validateCoupon";
import { fail, ok, readJson, route, text } from "../../_lib/http";

interface Line {
  productId: string;
  size?: string;
  color?: string;
  quantity: number;
}

/**
 * Prices a cart without placing an order. Uses the same helpers, in the same order, as the website's
 * placeOrder — which stays the authority and refuses an order whose total differs from this one.
 */
export const POST = route(async (req: NextRequest) => {
  const body = await readJson(req);
  const items = Array.isArray(body.items) ? (body.items as Line[]).slice(0, 50) : [];
  if (!items.length) return fail("কার্টে কোনো পণ্য নেই");
  if (items.some((i) => !mongoose.isValidObjectId(i?.productId) || !(i.quantity >= 1 && i.quantity <= 20)))
    return fail("অবৈধ পণ্য তথ্য");

  await dbConnect();
  const products = await Product.find({
    _id: { $in: items.map((i) => i.productId) },
    ...publishedProductFilter(),
  }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines = items.map((item) => {
    const p = byId.get(item.productId);
    let problem: string | null = null;
    if (!p) problem = "পণ্যটি আর পাওয়া যাচ্ছে না";
    else {
      const size = item.size?.toUpperCase();
      const own = Object.entries((p.sizeStock ?? {}) as Record<string, number>);
      const sizeLeft = own.find(([k]) => k.toUpperCase() === size)?.[1];
      if (size && (p.soldOutSizes ?? []).some((s) => s.toUpperCase() === size)) problem = `${item.size} সাইজ স্টকে নেই`;
      else if (own.length && sizeLeft === undefined) problem = "সাইজ বাছাই করুন";
      else if (p.stock < item.quantity || (sizeLeft !== undefined && sizeLeft < item.quantity))
        problem = "পর্যাপ্ত স্টক নেই";
    }
    return { ...item, unitPrice: p?.salePrice ?? 0, slug: p?.slug ?? "", problem };
  });

  const priced = lines.filter((l) => l.slug);
  const subtotal = priced.reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  const live = (await getEvents()).filter((e) => isEventLive(e));
  const pricing = priceWithEvents(
    priced.map((l, i) => ({ key: String(i), slug: l.slug, unitPrice: l.unitPrice, quantity: l.quantity })),
    live,
  );
  const goodsAfterOffers = subtotal - pricing.offerDiscount;

  const { delivery } = await getStoreSettings();
  const districtId = Number(body.districtId) || null;
  const freeByStore = delivery.freeDeliveryEnabled && goodsAfterOffers >= delivery.freeDeliveryThreshold;
  const isFree = Boolean(pricing.freeDelivery) || freeByStore;
  // null = can't be known until the district is chosen
  const deliveryCharge = isFree ? 0 : districtId ? deliveryChargeFor(districtId, goodsAfterOffers, delivery) : null;

  let couponDiscount = 0;
  let couponCode: string | null = null;
  let couponError: string | null = null;
  const requested = text(body.couponCode, 40);
  if (requested) {
    const result = await validateCoupon(requested, goodsAfterOffers);
    if (result.ok) {
      couponDiscount = Math.min(result.discountAmount, goodsAfterOffers);
      couponCode = result.code;
    } else couponError = result.error;
  }

  const discount = pricing.offerDiscount + couponDiscount;
  const total = Math.max(0, subtotal + (deliveryCharge ?? 0) - discount);

  const storeGap = amountToFreeDelivery(goodsAfterOffers, delivery);
  const eventGap = amountToEventFreeDelivery(goodsAfterOffers, live);
  const gaps = [storeGap, eventGap].filter((g): g is number => g !== null);

  return ok({
    lines: lines.map(({ productId, size, color, unitPrice, problem }) => ({ productId, size, color, unitPrice, problem })),
    subtotal,
    offers: pricing.applied.map((a) => ({ title: a.title, amount: a.amount })),
    offerDiscount: pricing.offerDiscount,
    couponCode,
    couponDiscount,
    couponError,
    deliveryCharge,
    total,
    // Cash on delivery: the delivery charge is paid online now, the goods on delivery
    codPayNow: deliveryCharge ?? 0,
    codPayLater: Math.max(0, subtotal - discount),
    freeDeliveryGap: isFree || !gaps.length ? null : Math.min(...gaps),
  });
});
