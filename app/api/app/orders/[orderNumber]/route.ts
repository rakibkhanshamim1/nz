import { NextRequest } from "next/server";
import dbConnect from "@/db/connect/dbConnect";
import Order from "@/db/models/Order";
import { deriveGuestToken } from "@/lib/guestToken";
import { getAppUser } from "../../_lib/appAuth";
import { canAccessOrder, orderJson } from "../../_lib/serialize";
import { fail, ok, route } from "../../_lib/http";

export const dynamic = "force-dynamic";

export const GET = route(async (req: NextRequest, { params }: { params: { orderNumber: string } }) => {
  await dbConnect();
  const order = await Order.findOne({ orderNumber: params.orderNumber.trim().toUpperCase() }).lean();
  const user = await getAppUser(req);
  // Same answer for "missing" and "not yours", so order numbers can't be probed
  if (!order || !canAccessOrder(order, user, req.headers.get("x-guest-token")))
    return fail("অর্ডার পাওয়া যায়নি", 404);
  return ok({ ...orderJson(order), payToken: deriveGuestToken(String(order._id)) });
});
