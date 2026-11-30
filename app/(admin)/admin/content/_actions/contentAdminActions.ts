"use server";

import dbConnect from "@/db/connect/dbConnect";
import ContentModel from "@/db/models/Content";
import Faq from "@/db/models/Faq";
import { guardPage } from "@/app/utils/authz";
import { revalidatePath } from "next/cache";
import type { ContentSlug } from "@/db/content";
import { EVENT_MAX_COUNT, EVENT_MAX_PRODUCTS, EVENT_TYPES, newEvent, type StoreEvent } from "@/db/events";
import { sanitizeRichText } from "@/db/utils/sanitizeHtml";

const RICH_TEXT_SLUGS: ContentSlug[] = ["terms", "return-policy", "privacy"];

async function guardContent() {
  return guardPage("content_management");
}

// ─── Home page events ─────────────────────────────────────────────────────────

/** Never trust the browser: rebuild every event field by field with limits. */
function cleanEvent(raw: unknown, index: number): StoreEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const type = EVENT_TYPES.includes(r.type as StoreEvent["type"]) ? (r.type as StoreEvent["type"]) : "custom";
  const d = newEvent(type, "");
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const int = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  const iso = (v: unknown) =>
    typeof v === "string" && v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : "";
  const color = (v: unknown, fallback: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
  // Only on-site links, so an event can't send shoppers to another website
  const link = text(r.link, 200);
  const id = text(r.id, 40).replace(/[^\w-]/g, "") || `ev-${Date.now().toString(36)}-${index}`;

  return {
    id,
    type,
    isEnabled: r.isEnabled === true,
    name: text(r.name, 60) || d.name,
    badge: text(r.badge, 40),
    title: text(r.title, 80) || d.title,
    subtitle: text(r.subtitle, 160),
    terms: text(r.terms, 200),
    buttonText: text(r.buttonText, 30),
    link: link.startsWith("/") && !link.startsWith("//") ? link : "/shop",
    startAt: iso(r.startAt),
    endAt: iso(r.endAt),
    bgFrom: color(r.bgFrom, d.bgFrom),
    bgTo: color(r.bgTo, d.bgTo),
    accent: color(r.accent, d.accent),
    productSlugs: Array.isArray(r.productSlugs)
      ? Array.from(new Set(r.productSlugs.filter((x): x is string => typeof x === "string" && x.length <= 200))).slice(
          0,
          EVENT_MAX_PRODUCTS,
        )
      : [],
    appliesTo: r.appliesTo === "selected" ? "selected" : "all",
    productTag: text(r.productTag, 24),
    buyQty: int(r.buyQty, 1, 10, 1),
    getQty: int(r.getQty, 1, 10, 1),
    percent: int(r.percent, 1, 95, 30),
    minAmount: int(r.minAmount, 0, 1_000_000, 0),
    highlight: text(r.highlight, 24),
  };
}

export async function saveEvents(
  items: unknown[],
): Promise<{ ok: true; items: StoreEvent[] } | { ok: false; error: string }> {
  await guardContent();
  if (!Array.isArray(items)) return { ok: false, error: "অবৈধ ডেটা" };
  if (items.length > EVENT_MAX_COUNT) return { ok: false, error: `সর্বোচ্চ ${EVENT_MAX_COUNT}টি ইভেন্ট রাখা যাবে` };

  const clean = items.map(cleanEvent).filter((e): e is StoreEvent => e !== null);
  const ids = new Set<string>();
  for (const e of clean) {
    if (ids.has(e.id)) e.id = `${e.id}-${ids.size}`;
    ids.add(e.id);
    if (e.startAt && e.endAt && Date.parse(e.endAt) <= Date.parse(e.startAt))
      return { ok: false, error: `"${e.name}" — শেষ সময় শুরুর সময়ের পরে হতে হবে` };
  }

  try {
    await dbConnect();
    await ContentModel.findOneAndUpdate({ slug: "events" }, { $set: { data: { items: clean } } }, { upsert: true });
    revalidatePath("/");
    revalidatePath("/admin/content");
    return { ok: true, items: clean };
  } catch {
    return { ok: false, error: "সংরক্ষণ করতে ব্যর্থ" };
  }
}

// ─── Generic content block save ───────────────────────────────────────────────

export async function saveContent(
  slug: ContentSlug,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await guardContent();
  await dbConnect();

  try {
    // Events have their own validated save (saveEvents) — never through the generic one
    if (slug === "events") return { ok: false, error: "Use saveEvents" };
    const sanitized = RICH_TEXT_SLUGS.includes(slug) && typeof data.body === "string"
      ? { ...data, body: sanitizeRichText(data.body) }
      : data;

    await ContentModel.findOneAndUpdate(
      { slug },
      { $set: { data: sanitized } },
      { upsert: true, new: true },
    );
    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath("/about");
    revalidatePath("/size-guide");
    revalidatePath("/terms-and-conditions");
    revalidatePath("/return-policy");
    revalidatePath("/privacy-policy");
    revalidatePath("/faq");
    revalidatePath("/admin/content");
    return { ok: true };
  } catch {
    return { ok: false, error: "সংরক্ষণ করতে ব্যর্থ" };
  }
}

// ─── FAQ CRUD ─────────────────────────────────────────────────────────────────

export interface FaqInput {
  question: string;
  answer: string;
  category: string;
  order: number;
  isPublished: boolean;
}

export async function createFaq(
  input: FaqInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await guardContent();
  if (!input.question?.trim()) return { ok: false, error: "প্রশ্ন প্রয়োজন" };
  if (!input.answer?.trim()) return { ok: false, error: "উত্তর প্রয়োজন" };

  await dbConnect();
  await Faq.create({
    question: input.question.trim(),
    answer: input.answer.trim(),
    category: input.category?.trim() || "",
    order: input.order || 0,
    isPublished: input.isPublished,
  });
  revalidatePath("/faq");
  revalidatePath("/admin/content");
  return { ok: true };
}

export async function updateFaq(
  id: string,
  input: FaqInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await guardContent();
  if (!input.question?.trim()) return { ok: false, error: "প্রশ্ন প্রয়োজন" };
  if (!input.answer?.trim()) return { ok: false, error: "উত্তর প্রয়োজন" };

  await dbConnect();
  await Faq.findByIdAndUpdate(id, {
    question: input.question.trim(),
    answer: input.answer.trim(),
    category: input.category?.trim() || "",
    order: input.order || 0,
    isPublished: input.isPublished,
  });
  revalidatePath("/faq");
  revalidatePath("/admin/content");
  return { ok: true };
}

export async function deleteFaq(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await guardContent();
  await dbConnect();
  await Faq.findByIdAndDelete(id);
  revalidatePath("/faq");
  revalidatePath("/admin/content");
  return { ok: true };
}

export async function toggleFaqPublished(
  id: string,
  isPublished: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await guardContent();
  await dbConnect();
  await Faq.findByIdAndUpdate(id, { isPublished });
  revalidatePath("/faq");
  revalidatePath("/admin/content");
  return { ok: true };
}
