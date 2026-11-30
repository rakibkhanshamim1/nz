"use server";

import mongoose from "mongoose";
import dbConnect from "@/db/connect/dbConnect";
import Order from "@/db/models/Order";
import Product from "@/db/models/Product";
import { publishedProductFilter } from "@/db/utils/productVisibility";
import { getUser } from "@/app/utils/getUser";
import { deriveGuestToken } from "@/lib/guestToken";
import { releaseStock, reserveStock } from "@/db/utils/orderStock";
import { sendOrderConfirmation } from "@/app/lib/sms";
import { deliveryChargeFor } from "@/db/settings";
import { getStoreSettings } from "@/db/settings.server";
import { validateCoupon } from "@/db/actions/validateCoupon";
import Coupon from "@/db/models/Coupon";
import { isEventLive } from "@/db/events";
import { getEvents } from "@/db/events.server";
import { priceWithEvents, type AppliedOffer } from "@/db/eventPricing";
import {
  getDivisionById,
  getDistrictById,
  getUpazilaById,
} from "@/data/bd-locations";

export type ActionResult<T = undefined> =
  | { success: true; data: T }
  /** priceChanged: an offer started/ended since checkout loaded — the client should reload prices */
  | { success: false; error: string; priceChanged?: boolean };

export interface PlaceOrderInput {
  customer: {
    name: string;
    phone: string;
    email?: string;
    divisionId: number;
    districtId: number;
    upazilaId?: number;
    address: string;
  };
  note?: string;
  paymentMethod: "cod" | "online";
  items: {
    productId: string;
    size?: string;
    color?: string;
    colorHex?: string;
    quantity: number;
  }[];
  mode: "cart" | "buynow";
  couponCode?: string;
  /** The total checkout showed; if the server's total differs (offer ended, price changed) the order is refused */
  expectedTotal?: number;
}

function generateOrderNumber(): string {
  const date = new Date();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `NEE-${y}${m}${d}-${rand}`;
}

export async function placeOrder(
  input: PlaceOrderInput,
): Promise<ActionResult<{ orderNumber: string; orderId: string; guestToken?: string }>> {
  // Validate input shape
  if (!input.customer?.name?.trim())
    return { success: false, error: "নাম প্রয়োজন" };
  if (!input.customer?.phone?.trim())
    return { success: false, error: "মোবাইল নম্বর প্রয়োজন" };
  if (!input.customer?.divisionId)
    return { success: false, error: "বিভাগ নির্বাচন করুন" };
  if (!input.customer?.districtId)
    return { success: false, error: "জেলা নির্বাচন করুন" };
  if (!input.customer?.address?.trim())
    return { success: false, error: "ঠিকানা প্রয়োজন" };
  if (!input.items?.length)
    return { success: false, error: "কার্টে কোনো পণ্য নেই" };
  if (!["cod", "online"].includes(input.paymentMethod))
    return { success: false, error: "পেমেন্ট পদ্ধতি নির্বাচন করুন" };

  // Server-side location validation
  const divisionData = getDivisionById(input.customer.divisionId);
  if (!divisionData) return { success: false, error: "অবৈধ বিভাগ" };

  const districtData = getDistrictById(input.customer.districtId);
  if (!districtData) return { success: false, error: "অবৈধ জেলা" };
  if (districtData.division_id !== input.customer.divisionId)
    return { success: false, error: "জেলাটি নির্বাচিত বিভাগের অন্তর্গত নয়" };

  let upazilaData = undefined;
  if (input.customer.upazilaId) {
    upazilaData = getUpazilaById(input.customer.upazilaId);
    if (!upazilaData) return { success: false, error: "অবৈধ উপজেলা" };
    if (upazilaData.district_id !== input.customer.districtId)
      return { success: false, error: "উপজেলাটি নির্বাচিত জেলার অন্তর্গত নয়" };
  }

  const phoneRegex = /^01[3-9]\d{8}$/;
  if (!phoneRegex.test(input.customer.phone.replace(/\s/g, "")))
    return { success: false, error: "বৈধ বাংলাদেশি মোবাইল নম্বর দিন" };

  if (input.items.some((i) => !mongoose.isValidObjectId(i.productId)))
    return { success: false, error: "অবৈধ পণ্য তথ্য" };

  if (input.items.some((i) => !i.quantity || i.quantity < 1 || i.quantity > 20))
    return { success: false, error: "পরিমাণ ১–২০ হতে হবে" };

  try {
    await dbConnect();

    // Re-fetch product prices from DB — never trust client prices
    const productIds = input.items.map((i) => new mongoose.Types.ObjectId(i.productId));
    const products = await Product.find({ _id: { $in: productIds }, ...publishedProductFilter() }).lean();

    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const orderItems = [];
    /** Stock to take per product (and per size when the product tracks stock per size) */
    const reservations: { product: mongoose.Types.ObjectId; quantity: number; sizeKey?: string }[] = [];
    // Totals across the whole cart, so two lines of the same product/size can't exceed stock together
    const wantedTotal = new Map<string, number>();
    const wantedSize = new Map<string, number>();

    for (const inputItem of input.items) {
      const product = productMap.get(inputItem.productId);
      if (!product) return { success: false, error: `পণ্যটি পাওয়া যায়নি` };

      const totalWanted = (wantedTotal.get(inputItem.productId) ?? 0) + inputItem.quantity;
      wantedTotal.set(inputItem.productId, totalWanted);
      if (product.stock < totalWanted)
        return { success: false, error: `${product.name} স্টকে নেই` };

      // Per-size stock: the chosen size must exist and have enough units left
      const sizeStock = (product.sizeStock ?? {}) as Record<string, number>;
      const perSize = Object.keys(sizeStock).length > 0;
      let sizeKey: string | undefined;
      if (perSize) {
        sizeKey = inputItem.size
          ? Object.keys(sizeStock).find((k) => k.toUpperCase() === inputItem.size!.toUpperCase())
          : undefined;
        if (!sizeKey)
          return { success: false, error: `${product.name} — সাইজ বাছাই করুন` };
        const k = `${inputItem.productId}|${sizeKey}`;
        const sizeWanted = (wantedSize.get(k) ?? 0) + inputItem.quantity;
        wantedSize.set(k, sizeWanted);
        const left = Number(sizeStock[sizeKey]) || 0;
        if (left < sizeWanted)
          return {
            success: false,
            error:
              left > 0
                ? `${product.name} — ${sizeKey} সাইজে মাত্র ${left}টি বাকি আছে।`
                : `${product.name} — ${sizeKey} সাইজ এখন স্টকে নেই। কার্ট থেকে সরিয়ে অন্য সাইজ বেছে নিন।`,
          };
      }
      reservations.push({
        product: new mongoose.Types.ObjectId(inputItem.productId),
        quantity: inputItem.quantity,
        sizeKey,
      });
      // Admin-marked sold-out sizes can't be ordered, even if they're still sitting in an old cart
      if (
        inputItem.size &&
        (product.soldOutSizes ?? []).some((s) => s.toUpperCase() === inputItem.size!.toUpperCase())
      )
        return {
          success: false,
          error: `${product.name} — ${inputItem.size} সাইজ এখন স্টকে নেই। কার্ট থেকে সরিয়ে অন্য সাইজ বেছে নিন।`,
        };

      orderItems.push({
        product: new mongoose.Types.ObjectId(inputItem.productId),
        name: product.name,
        slug: product.slug,
        // Thumbnail of the chosen color when it has its own images — looked up in the DB, never trusted from the client
        image:
          (inputItem.color
            ? (product.colorImages as Record<string, string[]> | undefined)?.[inputItem.color]?.[0]
            : undefined) ??
          product.images?.[0] ??
          "",
        sku: product.sku,
        size: inputItem.size,
        color: inputItem.color,
        colorHex: inputItem.colorHex,
        quantity: inputItem.quantity,
        unitPrice: product.salePrice,
        totalPrice: product.salePrice * inputItem.quantity,
      });
    }

    const subtotal = orderItems.reduce((s, i) => s + i.totalPrice, 0);

    // Live store events (Buy X Get Y, discount, flash sale, free delivery) — DB prices, same engine as checkout
    const liveEvents = (await getEvents()).filter((e) => isEventLive(e));
    const pricing = priceWithEvents(
      orderItems.map((it, i) => ({ key: String(i), slug: it.slug, unitPrice: it.unitPrice, quantity: it.quantity })),
      liveEvents,
    );
    const offerDiscount = pricing.offerDiscount;
    const goodsAfterOffers = subtotal - offerDiscount;

    const { delivery } = await getStoreSettings();
    const normalDelivery = deliveryChargeFor(input.customer.districtId, goodsAfterOffers, delivery);
    const deliveryCharge = pricing.freeDelivery ? 0 : normalDelivery;
    const appliedOffers: AppliedOffer[] = [...pricing.applied];
    if (pricing.freeDelivery && normalDelivery > 0)
      appliedOffers.push({ ...pricing.freeDelivery, type: "free-delivery", amount: normalDelivery });

    // Validate coupon server-side — on the price after offers
    let couponDiscount = 0;
    let appliedCouponCode: string | undefined;
    if (input.couponCode?.trim()) {
      const couponResult = await validateCoupon(input.couponCode.trim(), goodsAfterOffers);
      if (!couponResult.ok) return { success: false, error: couponResult.error };
      couponDiscount = Math.min(couponResult.discountAmount, goodsAfterOffers);
      appliedCouponCode = couponResult.code;
    }

    const discount = offerDiscount + couponDiscount;
    const totalAmount = Math.max(0, subtotal + deliveryCharge - discount);

    // Checkout showed a different total (an offer started/ended meanwhile) — don't charge a surprise amount
    if (typeof input.expectedTotal === "number" && input.expectedTotal !== totalAmount)
      return {
        success: false,
        priceChanged: true,
        error: `অফার বা দাম আপডেট হয়েছে — নতুন সর্বমোট BDT ${totalAmount.toLocaleString("en-US")}। হিসাব দেখে আবার অর্ডার করুন।`,
      };

    const paymentAmount =
      input.paymentMethod === "cod" ? deliveryCharge : totalAmount;
    const dueAmount =
      input.paymentMethod === "cod" ? subtotal - discount : 0;

    // Get authenticated user if any
    const authUser = await getUser();
    const customerType = authUser ? "registered" : "guest";

    // Generate unique order number (retry up to 3 times on collision)
    let orderNumber = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      const candidate = generateOrderNumber();
      const exists = await Order.exists({ orderNumber: candidate });
      if (!exists) { orderNumber = candidate; break; }
    }
    if (!orderNumber) return { success: false, error: "অর্ডার নম্বর তৈরি করতে ব্যর্থ" };

    // Take stock before saving the order — all items or none; fails if someone bought the last unit meanwhile
    const stockLines = reservations.map((r) => ({ product: r.product, quantity: r.quantity, size: r.sizeKey }));
    const reserved = await reserveStock(stockLines);
    if (!reserved.ok)
      return { success: false, error: "দুঃখিত, এইমাত্র একটি পণ্যের স্টক শেষ হয়ে গেছে। কার্ট দেখে আবার চেষ্টা করুন।" };

    let order;
    try {
      order = await Order.create({
        orderNumber,
        user: authUser ? new mongoose.Types.ObjectId(authUser.id) : undefined,
        customerType,
        customer: {
          name: input.customer.name.trim(),
          phone: input.customer.phone.trim(),
          email: input.customer.email?.trim() || undefined,
          division: divisionData.name_bn,
          district: districtData.name_bn,
          upazila: upazilaData?.name_bn || undefined,
          address: input.customer.address.trim(),
        },
        note: input.note?.trim() || undefined,
        items: orderItems,
        subtotal,
        deliveryCharge,
        discount,
        offerDiscount,
        couponDiscount,
        appliedOffers,
        couponCode: appliedCouponCode,
        totalAmount,
        paymentAmount,
        dueAmount,
        currency: "BDT",
        payment: {
          method: input.paymentMethod,
          status: "pending",
          amount: paymentAmount,
          paidAmount: 0,
          dueAmount: paymentAmount,
          instructions:
            input.paymentMethod === "cod"
              ? "পণ্য ডেলিভারির সময় বাকি টাকা পরিশোধ করুন"
              : undefined,
        },
        status: "pending",
        delivery: {},
        activities: [
          {
            type: "order_created",
            title: "অর্ডার প্রদান করা হয়েছে",
            description: `${customerType === "guest" ? "অতিথি" : "নিবন্ধিত"} গ্রাহক কর্তৃক অর্ডার দেওয়া হয়েছে`,
            performedByRole: "customer",
            isInternal: false,
          },
        ],
      });
    } catch (err) {
      await releaseStock(stockLines); // the order wasn't saved — give the stock back
      throw err;
    }

    // Increment coupon usedCount
    if (appliedCouponCode) {
      await Coupon.findOneAndUpdate(
        { code: appliedCouponCode },
        { $inc: { usedCount: 1 } },
      );
    }

    const orderId = String(order._id);
    const guestToken = deriveGuestToken(orderId);

    // Fire-and-forget — SMS failure must not fail the order
    sendOrderConfirmation(
      input.customer.phone.trim(),
      input.customer.name.trim(),
      order.orderNumber,
      totalAmount,
      input.paymentMethod,
    ).catch((err) => console.error("[placeOrder] SMS send failed:", err));

    // Fire-and-forget admin notifications
    try {
      const { createNotificationsForAdmins } = await import("./admin/notification.action");
      const { sendPushToAdmins } = await import("@/lib/webpush");
      const eventId = `order:${order._id}`;
      createNotificationsForAdmins(
        "new_order",
        "নতুন অর্ডার",
        `${order.orderNumber} — ${input.customer.name.trim()} — ৳${totalAmount}`,
        `/admin/orders/${orderId}`,
        orderId,
        eventId,
      ).catch(() => {});
      sendPushToAdmins({
        title: "নতুন অর্ডার!",
        body: `${order.orderNumber} — ৳${totalAmount}`,
        url: `/admin/orders/${orderId}`,
      }).catch(() => {});
    } catch {}

    return {
      success: true,
      data: {
        orderNumber: order.orderNumber,
        orderId,
        guestToken,
      },
    };
  } catch (err) {
    console.error("[placeOrder] failed:", err);
    return { success: false, error: "অর্ডার প্রদানে সমস্যা হয়েছে। আবার চেষ্টা করুন।" };
  }
}

export async function getMyOrders(): Promise<ActionResult<unknown[]>> {
  const user = await getUser();
  if (!user) return { success: false, error: "লগইন করুন" };

  try {
    await dbConnect();
    const orders = await Order.find({ user: new mongoose.Types.ObjectId(user.id) })
      .sort({ createdAt: -1 })
      .select("-activities -__v")
      .lean();

    return {
      success: true,
      data: orders.map((o) => ({
        id: String(o._id),
        orderNumber: o.orderNumber,
        status: o.status,
        totalAmount: o.totalAmount,
        paymentMethod: o.payment.method,
        paymentStatus: o.payment.status,
        itemCount: o.items.length,
        createdAt: o.createdAt,
      })),
    };
  } catch {
    return { success: false, error: "তথ্য লোড করতে ব্যর্থ" };
  }
}
