import { NextRequest } from "next/server";
import Order from "@/db/models/Order";
import { placeOrder, type PlaceOrderInput } from "@/db/actions/order.action";
import { getMaintenanceStatus } from "@/db/settings.server";
import { getAppUser } from "../_lib/appAuth";
import { fail, ok, readJson, route, text } from "../_lib/http";

/**
 * Places an order (guest or signed in) through the website's own placeOrder, so prices, offers,
 * coupons, stock, SMS and admin notifications behave exactly as on neeshanz.com.
 */
export const POST = route(async (req: NextRequest) => {
  const maintenance = await getMaintenanceStatus();
  if (maintenance.enabled) return fail(maintenance.message, 503);

  const body = await readJson(req);
  const c = (body.customer ?? {}) as Record<string, unknown>;
  const items = Array.isArray(body.items) ? (body.items as PlaceOrderInput["items"]) : [];
  if (!items.every((i) => i && typeof i === "object" && Number.isInteger(i.quantity))) return fail("অবৈধ পণ্য তথ্য");

  const result = await placeOrder({
    customer: {
      name: text(c.name, 50),
      phone: text(c.phone, 20),
      email: text(c.email, 100) || undefined,
      divisionId: Number(c.divisionId),
      districtId: Number(c.districtId),
      upazilaId: Number(c.upazilaId) || undefined,
      address: text(c.address, 500),
    },
    note: text(body.note, 500) || undefined,
    paymentMethod: body.paymentMethod as PlaceOrderInput["paymentMethod"],
    items: items.map((i) => ({
      productId: String(i.productId),
      size: text(i.size, 20) || undefined,
      color: text(i.color, 40) || undefined,
      quantity: i.quantity,
    })),
    mode: body.mode === "buynow" ? "buynow" : "cart",
    couponCode: text(body.couponCode, 40) || undefined,
    expectedTotal: typeof body.expectedTotal === "number" ? body.expectedTotal : undefined,
  });

  if (!result.success)
    return fail(result.error, result.priceChanged ? 409 : 400, { priceChanged: result.priceChanged });

  const { orderId, orderNumber, guestToken } = result.data;

  // placeOrder reads the website's cookie session; link app users here
  const user = await getAppUser(req);
  if (user) await Order.updateOne({ _id: orderId }, { user: user._id, customerType: "registered" });

  const order = await Order.findById(orderId).select("totalAmount payment").lean();

  return ok(
    {
      orderId,
      orderNumber,
      token: guestToken,
      totalAmount: order?.totalAmount ?? 0,
      payNow: order?.payment.amount ?? 0,
    },
    201,
  );
});
