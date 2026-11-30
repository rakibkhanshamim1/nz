import { NextRequest } from "next/server";
import dbConnect from "@/db/connect/dbConnect";
import Order from "@/db/models/Order";
import { BD_PHONE_REGEX, normalizeBDPhone } from "@/app/utils/phone";
import { orderJson } from "../../_lib/serialize";
import { fail, ok, route } from "../../_lib/http";

export const dynamic = "force-dynamic";

/** Tracking without login needs both the order number and the phone it was placed with. */
export const GET = route(async (req: NextRequest) => {
  const orderNumber = req.nextUrl.searchParams.get("orderNumber")?.trim().toUpperCase().replace(/^#/, "");
  const phone = normalizeBDPhone(req.nextUrl.searchParams.get("phone") ?? "");
  if (!orderNumber || !BD_PHONE_REGEX.test(phone)) return fail("অর্ডার নম্বর ও সঠিক ফোন নম্বর দিন");

  await dbConnect();
  const order = await Order.findOne({ orderNumber, "customer.phone": phone }).lean();
  if (!order) return fail("অর্ডার পাওয়া যায়নি। নম্বর ও ফোন মিলছে না।", 404);
  return ok(orderJson(order));
});
