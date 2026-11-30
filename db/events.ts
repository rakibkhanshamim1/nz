/**
 * Store events shown on the home page (Buy X Get Y, discount, flash sale, free delivery, festival …).
 * Display only — prices/delivery are not changed automatically.
 * No mongoose here — safe to import from client and server.
 */

export const EVENT_TYPES = ["bogo", "discount", "flash", "free-delivery", "festival", "launch", "custom"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export interface StoreEvent {
  id: string;
  type: EventType;
  isEnabled: boolean;
  /** Internal name for the admin list, e.g. "Eid 2026" */
  name: string;
  badge: string;
  title: string;
  subtitle: string;
  terms: string;
  buttonText: string;
  link: string;
  /** ISO date-time or "" — shown only between startAt and endAt */
  startAt: string;
  endAt: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  /**
   * Picked products (up to EVENT_MAX_PRODUCTS). The first EVENT_SHOWCASE_PRODUCTS are shown on the
   * home page; with appliesTo "selected" these are also the only products the price rule covers.
   */
  productSlugs: string[];
  /** Which products the price rule (bogo / discount / flash) covers */
  appliesTo: "all" | "selected";
  /** Tag on the event's product cards; "" = automatic for the type */
  productTag: string;
  // Type-specific
  buyQty: number; // bogo
  getQty: number; // bogo
  percent: number; // discount, flash
  minAmount: number; // free-delivery (0 = every order)
  highlight: string; // festival, launch, custom — the big word, e.g. "ঈদ মোবারক"
}

export interface EventsContent {
  items: StoreEvent[];
}

export const EVENT_MAX_PRODUCTS = 24;
/** How many picked products the home page banner shows */
export const EVENT_SHOWCASE_PRODUCTS = 4;
export const EVENT_MAX_COUNT = 20;
/** At most this many live events are stacked on the home page */
export const EVENT_MAX_ON_HOME = 3;

export const bn = (n: number) => n.toLocaleString("bn-BD");

type TypeMeta = {
  label: string;
  hint: string;
  defaults: Partial<StoreEvent>;
};

/** Admin labels + starting copy/colours for a new event of each type */
export const EVENT_TYPE_META: Record<EventType, TypeMeta> = {
  bogo: {
    label: "Buy X Get Y ফ্রি",
    hint: "১টা কিনলে ১টা ফ্রি, ২টা কিনলে ১টা ফ্রি …",
    defaults: {
      badge: "সীমিত সময়ের অফার",
      title: "১টা কিনলে ১টা ফ্রি!",
      subtitle: "পছন্দের যেকোনো টি-শার্ট কিনুন, সাথে আরেকটা নিন একদম ফ্রি।",
      terms: "ফ্রি পণ্যটি সমান বা কম দামের হতে হবে। স্টক থাকা পর্যন্ত।",
      buttonText: "অফারটি নিন",
      bgFrom: "#1a1033",
      bgTo: "#4c1d95",
      accent: "#facc15",
    },
  },
  discount: {
    label: "ডিসকাউন্ট (%)",
    hint: "নির্দিষ্ট শতাংশ ছাড়",
    defaults: {
      badge: "মেগা সেল",
      title: "সব টি-শার্টে ৩০% পর্যন্ত ছাড়",
      subtitle: "সেরা কালেকশন এখন আরও কম দামে।",
      terms: "স্টক থাকা পর্যন্ত। অন্য অফারের সাথে প্রযোজ্য নয়।",
      buttonText: "শপিং করুন",
      bgFrom: "#5a1730",
      bgTo: "#be123c",
      accent: "#fde68a",
    },
  },
  flash: {
    label: "ফ্ল্যাশ সেল",
    hint: "অল্প সময়ের বড় ছাড়, কাউন্টডাউনসহ",
    defaults: {
      badge: "⚡ ফ্ল্যাশ সেল",
      title: "মাত্র কয়েক ঘণ্টা — ৪০% ছাড়!",
      subtitle: "সময় শেষ হওয়ার আগেই অর্ডার করুন।",
      terms: "সীমিত স্টক। সময় শেষে অফার বন্ধ।",
      buttonText: "এখনই কিনুন",
      bgFrom: "#111111",
      bgTo: "#7c2d12",
      accent: "#fb923c",
    },
  },
  "free-delivery": {
    label: "ফ্রি ডেলিভারি",
    hint: "নির্দিষ্ট টাকার উপরে বা সব অর্ডারে",
    defaults: {
      badge: "ডেলিভারি অফার",
      title: "সারা দেশে ফ্রি ডেলিভারি!",
      subtitle: "ঘরে বসেই অর্ডার করুন, ডেলিভারি চার্জ আমাদের।",
      terms: "নির্দিষ্ট সময় পর্যন্ত প্রযোজ্য।",
      buttonText: "অর্ডার করুন",
      bgFrom: "#052e2b",
      bgTo: "#0f766e",
      accent: "#5eead4",
    },
  },
  festival: {
    label: "উৎসব / সিজনাল",
    hint: "ঈদ, পূজা, পহেলা বৈশাখ, বিজয় দিবস …",
    defaults: {
      badge: "উৎসবের অফার",
      title: "ঈদ কালেকশন এসে গেছে",
      subtitle: "উৎসবের দিনে নিজেকে সাজান নতুন রঙে।",
      terms: "",
      buttonText: "কালেকশন দেখুন",
      bgFrom: "#0b2a1f",
      bgTo: "#14532d",
      accent: "#fcd34d",
      highlight: "ঈদ মোবারক",
    },
  },
  launch: {
    label: "নতুন কালেকশন",
    hint: "নতুন ড্রপ / লঞ্চ",
    defaults: {
      badge: "নতুন",
      title: "নতুন কালেকশন লঞ্চ হয়েছে",
      subtitle: "সবার আগে নিন এই সিজনের সেরা ডিজাইন।",
      terms: "",
      buttonText: "এখনই দেখুন",
      bgFrom: "#0f172a",
      bgTo: "#1e3a8a",
      accent: "#93c5fd",
      highlight: "NEW DROP",
    },
  },
  custom: {
    label: "কাস্টম",
    hint: "নিজের মতো যেকোনো ইভেন্ট",
    defaults: {
      badge: "বিশেষ ইভেন্ট",
      title: "আপনার ইভেন্টের শিরোনাম",
      subtitle: "",
      terms: "",
      buttonText: "বিস্তারিত দেখুন",
      bgFrom: "#18181b",
      bgTo: "#3f3f46",
      accent: "#f4f4f5",
      highlight: "SPECIAL",
    },
  },
};

export function newEvent(type: EventType, id: string): StoreEvent {
  return {
    id,
    type,
    isEnabled: false,
    name: EVENT_TYPE_META[type].label,
    badge: "",
    title: "",
    subtitle: "",
    terms: "",
    buttonText: "",
    link: "/shop",
    startAt: "",
    endAt: "",
    bgFrom: "#18181b",
    bgTo: "#3f3f46",
    accent: "#facc15",
    productSlugs: [],
    appliesTo: "all",
    productTag: "",
    buyQty: 1,
    getQty: 1,
    percent: 30,
    minAmount: 0,
    highlight: "",
    ...EVENT_TYPE_META[type].defaults,
  };
}

/** Enabled and inside its start/end window */
export function isEventLive(e: StoreEvent, now = Date.now()): boolean {
  if (!e.isEnabled) return false;
  const start = e.startAt ? Date.parse(e.startAt) : NaN;
  const end = e.endAt ? Date.parse(e.endAt) : NaN;
  if (!Number.isNaN(start) && start > now) return false;
  if (!Number.isNaN(end) && end <= now) return false;
  return true;
}

export type EventStatus = "live" | "scheduled" | "ended" | "off";

export function eventStatus(e: StoreEvent, now = Date.now()): EventStatus {
  if (!e.isEnabled) return "off";
  if (e.endAt && Date.parse(e.endAt) <= now) return "ended";
  if (e.startAt && Date.parse(e.startAt) > now) return "scheduled";
  return "live";
}

/** The big word/number of the event, e.g. "১+১", "৩০%", "ফ্রি", "ঈদ মোবারক" */
export function eventBigText(e: StoreEvent): string {
  switch (e.type) {
    case "bogo":
      return `${bn(e.buyQty)}+${bn(e.getQty)}`;
    case "discount":
    case "flash":
      return `${bn(e.percent)}%`;
    case "free-delivery":
      return "ফ্রি";
    default:
      return e.highlight || "অফার";
  }
}

/** Tag shown on the event's product cards */
export function eventProductTag(e: StoreEvent): string {
  if (e.productTag.trim()) return e.productTag.trim();
  switch (e.type) {
    case "bogo":
      return `${bn(e.buyQty)}+${bn(e.getQty)} ফ্রি`;
    case "discount":
      return `${bn(e.percent)}% ছাড়`;
    case "flash":
      return `⚡ ${bn(e.percent)}% ছাড়`;
    case "free-delivery":
      return "ফ্রি ডেলিভারি";
    default:
      return e.highlight || "অফার";
  }
}

/** One-line summary next to the button */
export function eventSummary(e: StoreEvent): string {
  switch (e.type) {
    case "bogo":
      return `প্রতি ${bn(e.buyQty)}টি কিনলে ${bn(e.getQty)}টি ফ্রি`;
    case "discount":
      return `${bn(e.percent)}% পর্যন্ত ছাড়`;
    case "flash":
      return "সীমিত সময় · সীমিত স্টক";
    case "free-delivery":
      return e.minAmount > 0 ? `৳${bn(e.minAmount)}+ অর্ডারে ডেলিভারি ফ্রি` : "সব অর্ডারে ডেলিভারি ফ্রি";
    default:
      return "";
  }
}
