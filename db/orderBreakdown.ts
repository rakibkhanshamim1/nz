/**
 * Splits an order's total discount into readable lines (each event offer, the coupon) for the
 * invoice and the admin order page. Client-safe. Works for old orders saved before offers existed.
 */

export interface OrderDiscountSource {
  discount?: number;
  offerDiscount?: number;
  couponDiscount?: number;
  couponCode?: string;
  appliedOffers?: { eventId?: string; title: string; type: string; amount: number }[];
}

export interface DiscountLine {
  kind: "offer" | "coupon" | "other";
  /** Offer title, or the coupon code */
  label: string;
  amount: number;
}

export interface OrderBreakdown {
  /** Lines that add up to order.discount */
  lines: DiscountLine[];
  /** Free-delivery offer: the delivery charge that was waived (not part of order.discount) */
  freeDelivery: { title: string; amount: number } | null;
}

export function orderBreakdown(o: OrderDiscountSource): OrderBreakdown {
  const offers = Array.isArray(o.appliedOffers) ? o.appliedOffers : [];
  const lines: DiscountLine[] = offers
    .filter((a) => a.type !== "free-delivery" && a.amount > 0)
    .map((a) => ({ kind: "offer" as const, label: a.title, amount: a.amount }));

  if ((o.couponDiscount ?? 0) > 0)
    lines.push({ kind: "coupon", label: o.couponCode ?? "", amount: o.couponDiscount! });

  // Anything not explained above (e.g. orders placed before the breakdown was saved)
  const rest = (o.discount ?? 0) - lines.reduce((s, l) => s + l.amount, 0);
  if (rest > 0) lines.push(o.couponCode ? { kind: "coupon", label: o.couponCode, amount: rest } : { kind: "other", label: "", amount: rest });

  const fd = offers.find((a) => a.type === "free-delivery" && a.amount > 0);
  return { lines, freeDelivery: fd ? { title: fd.title, amount: fd.amount } : null };
}
