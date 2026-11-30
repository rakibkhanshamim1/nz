/* eslint-disable @typescript-eslint/no-explicit-any */
// Turns database documents into the JSON shapes the mobile app reads.
import { verifyGuestToken } from "@/lib/guestToken";
import type { IUserDocument } from "@/db/models/User";

export const PRODUCT_CARD_FIELDS =
  "name slug category salePrice regularPrice discount images sizes soldOutSizes stock createdAt";

export function productCard(p: any) {
  return {
    _id: String(p._id),
    name: p.name,
    slug: p.slug,
    category: p.category ?? "",
    salePrice: p.salePrice,
    regularPrice: p.regularPrice,
    discount: p.discount ?? 0,
    image: p.images?.[0] ?? "",
    stock: p.stock ?? 0,
  };
}

/** A signed-in user owns an order placed from their account, or with their OTP-verified number. */
export function ownedOrderFilter(user: IUserDocument) {
  const or: Record<string, unknown>[] = [{ user: user._id }];
  if (user.isPhoneVerified) or.push({ "customer.phone": user.phone });
  return { $or: or };
}

export function canAccessOrder(order: any, user: IUserDocument | null, guestToken?: string | null) {
  if (guestToken && verifyGuestToken(String(order._id), guestToken)) return true;
  if (!user) return false;
  if (order.user && String(order.user) === String(user._id)) return true;
  return user.isPhoneVerified && order.customer.phone === user.phone;
}

const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : undefined);

export function orderJson(o: any) {
  return {
    _id: String(o._id),
    orderNumber: o.orderNumber,
    status: o.status,
    createdAt: iso(o.createdAt),
    customer: {
      name: o.customer.name,
      phone: o.customer.phone,
      division: o.customer.division,
      district: o.customer.district,
      upazila: o.customer.upazila,
      address: o.customer.address,
    },
    items: (o.items ?? []).map((i: any) => ({
      name: i.name,
      slug: i.slug,
      image: i.image,
      size: i.size,
      color: i.color,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      totalPrice: i.totalPrice,
    })),
    subtotal: o.subtotal,
    deliveryCharge: o.deliveryCharge,
    discount: o.discount ?? 0,
    couponCode: o.couponCode,
    totalAmount: o.totalAmount,
    dueAmount: o.dueAmount ?? 0,
    payment: {
      method: o.payment.method,
      status: o.payment.status,
      amount: o.payment.amount,
      gateway: o.payment.gateway,
      rejectionReason: o.payment.rejectionReason,
    },
    delivery: {
      courier: o.delivery?.courier,
      trackingNumber: o.delivery?.trackingNumber,
      trackingUrl: o.delivery?.trackingUrl,
      shippedAt: iso(o.delivery?.shippedAt),
      deliveredAt: iso(o.delivery?.deliveredAt),
      estimatedDeliveryAt: iso(o.delivery?.estimatedDeliveryAt),
    },
    // Internal staff notes never leave the server
    activities: (o.activities ?? [])
      .filter((a: any) => !a.isInternal)
      .map((a: any) => ({ title: a.title, status: a.status, createdAt: iso(a.createdAt) })),
  };
}

export function userJson(u: IUserDocument) {
  return {
    _id: String(u._id),
    phone: u.phone,
    name: u.name ?? "",
    email: u.email ?? "",
    profileImage: u.profileImage ?? "",
    addresses: (u.addresses ?? []).map((a) => ({
      _id: String(a._id),
      label: a.label,
      name: a.name,
      phone: a.phone,
      address: a.address,
      district: a.district,
      city: a.city,
      isDefault: a.isDefault,
    })),
  };
}
