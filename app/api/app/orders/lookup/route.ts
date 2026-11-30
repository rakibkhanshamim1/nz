import { NextRequest } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/db/connect/dbConnect";
import Order from "@/db/models/Order";
import { deriveGuestToken, verifyGuestToken } from "@/lib/guestToken";
import { getAppUser } from "../../_lib/appAuth";
import { orderJson, ownedOrderFilter } from "../../_lib/serialize";
import { ok, readJson, route } from "../../_lib/http";

/**
 * The order list: a signed-in user's orders, plus the guest orders saved on this phone
 * (each proven by the secret token it was given when placed).
 */
export const POST = route(async (req: NextRequest) => {
  const body = await readJson(req);
  const saved = Array.isArray(body.orders) ? (body.orders as { orderId?: string; token?: string }[]) : [];
  const ids = saved
    .slice(0, 50)
    .filter((o) => mongoose.isValidObjectId(o?.orderId) && typeof o.token === "string")
    .filter((o) => verifyGuestToken(o.orderId!, o.token!))
    .map((o) => o.orderId);

  const user = await getAppUser(req);
  const or: Record<string, unknown>[] = [];
  if (ids.length) or.push({ _id: { $in: ids } });
  if (user) or.push(...ownedOrderFilter(user).$or);
  if (!or.length) return ok({ orders: [] });

  await dbConnect();
  const orders = await Order.find({ $or: or }).sort({ createdAt: -1 }).limit(50).lean();
  // Everything returned here belongs to the caller, so each may be paid for
  return ok({ orders: orders.map((o) => ({ ...orderJson(o), payToken: deriveGuestToken(String(o._id)) })) });
});
