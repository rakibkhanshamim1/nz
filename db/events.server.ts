// Server-only reader for home page events.
import { cache } from "react";
import dbConnect from "@/db/connect/dbConnect";
import ContentModel from "@/db/models/Content";
import { EVENT_TYPES, newEvent, type StoreEvent } from "./events";

/** Fill any missing/odd fields so old or partial records always render */
export function normalizeEvent(raw: unknown, fallbackId: string): StoreEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const type = EVENT_TYPES.includes(r.type as StoreEvent["type"]) ? (r.type as StoreEvent["type"]) : "custom";
  const base = newEvent(type, typeof r.id === "string" && r.id ? r.id : fallbackId);
  const merged = { ...base } as Record<string, unknown>;
  for (const key of Object.keys(base) as (keyof StoreEvent)[]) {
    const v = r[key];
    if (v !== undefined && typeof v === typeof base[key]) merged[key] = v;
  }
  merged.type = type;
  if (!Array.isArray(r.productSlugs)) merged.productSlugs = [];
  return merged as unknown as StoreEvent;
}

/** All events in admin order. Converts the earlier single "offer-event" block if that's all there is. */
export const getEvents = cache(async (): Promise<StoreEvent[]> => {
  await dbConnect();
  const doc = await ContentModel.findOne({ slug: "events" }).select("data").lean();
  const items = (doc?.data as { items?: unknown[] } | undefined)?.items;
  if (Array.isArray(items)) {
    return items
      .map((e, i) => normalizeEvent(e, `ev-${i}`))
      .filter((e): e is StoreEvent => e !== null);
  }

  // Legacy: the one "Buy X Get Y" offer saved before multiple events existed
  const legacy = await ContentModel.findOne({ slug: "offer-event" }).select("data").lean();
  if (legacy?.data && Object.keys(legacy.data).length) {
    const e = normalizeEvent({ ...legacy.data, type: "bogo", id: "ev-legacy", name: "Buy X Get Y ফ্রি" }, "ev-legacy");
    return e ? [e] : [];
  }
  return [];
});
