/**
 * Applies live store events (Buy X Get Y, discount, flash sale, free delivery) to a cart.
 * Pure and client-safe: checkout uses it to show prices, placeOrder uses the same function
 * on the server with DB prices — the server result is what gets charged.
 *
 * Rules
 * - One offer per product: a line is claimed by the first event (admin order) that covers it.
 * - discount / flash: percent off the unit price, rounded to whole taka per unit.
 * - bogo (buy X get Y): the event's units are sorted by price, high → low; in every full group
 *   of X+Y units the cheapest Y are free.
 * - free-delivery: order-level; applies when the goods total after offer discounts ≥ minAmount.
 */
import type { EventType, StoreEvent } from "./events";

export const PRICING_EVENT_TYPES: EventType[] = ["bogo", "discount", "flash", "free-delivery"];

export interface PricingLine {
  /** Unique per cart line (e.g. its index) */
  key: string;
  slug: string;
  unitPrice: number;
  quantity: number;
}

export interface AppliedOffer {
  eventId: string;
  title: string;
  type: EventType;
  /** Taka saved by this offer (for free delivery: filled in by the caller once the charge is known) */
  amount: number;
}

export interface PricingResult {
  /** Total taka off the goods from bogo/discount/flash */
  offerDiscount: number;
  /** Taka off per line key */
  lineDiscount: Record<string, number>;
  /** Product offers that changed the price, in admin order */
  applied: AppliedOffer[];
  /** The free-delivery event that applies, if any */
  freeDelivery: { eventId: string; title: string } | null;
}

export function isPricingEvent(e: StoreEvent): boolean {
  return PRICING_EVENT_TYPES.includes(e.type);
}

/** Does this event's price rule cover the product? */
export function eventCovers(e: StoreEvent, slug: string): boolean {
  return e.appliesTo === "all" || e.productSlugs.includes(slug);
}

/** `liveEvents` must already be filtered to live ones (isEventLive), in admin order. */
export function priceWithEvents(lines: PricingLine[], liveEvents: StoreEvent[]): PricingResult {
  const lineDiscount: Record<string, number> = {};
  const applied: AppliedOffer[] = [];
  const claimed = new Map<string, StoreEvent>();

  const productEvents = liveEvents.filter((e) => e.type === "bogo" || e.type === "discount" || e.type === "flash");
  for (const e of productEvents) {
    for (const l of lines) {
      if (!claimed.has(l.key) && l.quantity > 0 && l.unitPrice > 0 && eventCovers(e, l.slug)) claimed.set(l.key, e);
    }
  }

  for (const e of productEvents) {
    const mine = lines.filter((l) => claimed.get(l.key) === e);
    if (!mine.length) continue;
    let saved = 0;

    if (e.type === "discount" || e.type === "flash") {
      const pct = Math.min(95, Math.max(0, e.percent));
      for (const l of mine) {
        const off = Math.round((l.unitPrice * pct) / 100) * l.quantity;
        if (off > 0) {
          lineDiscount[l.key] = (lineDiscount[l.key] ?? 0) + off;
          saved += off;
        }
      }
    } else {
      // bogo
      const buy = Math.max(1, e.buyQty);
      const get = Math.max(1, e.getQty);
      const group = buy + get;
      const units = mine
        .flatMap((l) => Array.from({ length: l.quantity }, () => ({ key: l.key, price: l.unitPrice })))
        .sort((a, b) => b.price - a.price);
      for (let start = 0; start + group <= units.length; start += group) {
        for (const u of units.slice(start + buy, start + group)) {
          lineDiscount[u.key] = (lineDiscount[u.key] ?? 0) + u.price;
          saved += u.price;
        }
      }
    }

    if (saved > 0) applied.push({ eventId: e.id, title: e.title, type: e.type, amount: saved });
  }

  const offerDiscount = applied.reduce((s, a) => s + a.amount, 0);
  const goodsAfterOffers = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) - offerDiscount;

  const fd = liveEvents.find((e) => e.type === "free-delivery" && goodsAfterOffers >= Math.max(0, e.minAmount));
  return {
    offerDiscount,
    lineDiscount,
    applied,
    freeDelivery: fd ? { eventId: fd.id, title: fd.title } : null,
  };
}

/** For a free-delivery event that doesn't apply yet: taka still needed, else null */
export function amountToEventFreeDelivery(goodsAfterOffers: number, liveEvents: StoreEvent[]): number | null {
  const fd = liveEvents
    .filter((e) => e.type === "free-delivery" && e.minAmount > goodsAfterOffers)
    .sort((a, b) => a.minAmount - b.minAmount)[0];
  return fd ? fd.minAmount - goodsAfterOffers : null;
}
