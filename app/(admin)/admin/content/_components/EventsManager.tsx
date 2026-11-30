"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveEvents } from "../_actions/contentAdminActions";
import {
  EVENT_MAX_COUNT,
  EVENT_MAX_ON_HOME,
  EVENT_MAX_PRODUCTS,
  EVENT_SHOWCASE_PRODUCTS,
  EVENT_TYPES,
  EVENT_TYPE_META,
  bn,
  eventBigText,
  eventProductTag,
  eventStatus,
  newEvent,
  type EventStatus,
  type EventType,
  type StoreEvent,
} from "@/db/events";

export interface EventProductOption {
  slug: string;
  name: string;
  image?: string;
  price: number;
}

const STATUS_UI: Record<EventStatus, { label: string; cls: string }> = {
  live: { label: "লাইভ", cls: "bg-green-500/15 text-green-600" },
  scheduled: { label: "নির্ধারিত", cls: "bg-amber-500/15 text-amber-600" },
  ended: { label: "শেষ", cls: "bg-red-500/10 text-red-500" },
  off: { label: "বন্ধ", cls: "bg-[var(--soft)] text-[var(--mute)]" },
};

const uid = () => `ev-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** ISO → <input type="datetime-local"> value in the admin's own time zone */
function toLocalInput(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
/** datetime-local value (admin's time zone) → ISO */
function fromLocalInput(v: string): string {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}
const fmtDate = (iso: string) =>
  iso ? new Date(iso).toLocaleString("bn-BD", { dateStyle: "medium", timeStyle: "short" }) : "";

export default function EventsManager({
  initial,
  products,
}: {
  initial: StoreEvent[];
  products: EventProductOption[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [editing, setEditing] = useState<StoreEvent | null>(null);
  const [picking, setPicking] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  /** Save the whole list right away; the server returns the cleaned version */
  function persist(next: StoreEvent[], okText = "✓ সংরক্ষিত হয়েছে", after?: () => void) {
    setMsg(null);
    startTransition(async () => {
      const res = await saveEvents(next);
      if (!res.ok) {
        setMsg({ ok: false, text: res.error });
        return;
      }
      setItems(res.items);
      setMsg({ ok: true, text: okText });
      after?.();
      router.refresh();
    });
  }

  const liveCount = items.filter((e) => eventStatus(e) === "live").length;

  if (editing) {
    return (
      <EventEditor
        event={editing}
        products={products}
        saving={isPending}
        error={msg && !msg.ok ? msg.text : ""}
        onCancel={() => {
          setEditing(null);
          setMsg(null);
        }}
        onSave={(ev) => {
          const exists = items.some((e) => e.id === ev.id);
          const next = exists ? items.map((e) => (e.id === ev.id ? ev : e)) : [ev, ...items];
          persist(next, "✓ ইভেন্ট সংরক্ষিত হয়েছে", () => setEditing(null));
        }}
      />
    );
  }

  return (
    <div className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="font-display font-bold text-xl">Events</h2>
          <p className="text-sm text-[var(--mute)] mt-0.5">
            হোমপেজের অফার ও ইভেন্ট — Buy X Get Y, ডিসকাউন্ট, ফ্ল্যাশ সেল, ফ্রি ডেলিভারি, উৎসব …
          </p>
          <p className="text-xs text-[var(--mute)] mt-1">
            এখন লাইভ: <b className="text-[var(--ink)]">{bn(liveCount)}</b> · হোমপেজে উপর থেকে সর্বোচ্চ {bn(EVENT_MAX_ON_HOME)}টি দেখায়
          </p>
        </div>
        <button
          type="button"
          className="btn-solid"
          disabled={items.length >= EVENT_MAX_COUNT}
          onClick={() => setPicking((v) => !v)}
        >
          + নতুন ইভেন্ট
        </button>
      </div>

      {/* Type picker */}
      {picking && (
        <div className="mb-6 rounded-2xl border border-[var(--line)] p-4">
          <p className="sub-h">কোন ধরনের ইভেন্ট?</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {EVENT_TYPES.map((t) => {
              const d = newEvent(t, "");
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setPicking(false);
                    setEditing(newEvent(t, uid()));
                  }}
                  className="text-left rounded-xl p-3 text-white transition hover:-translate-y-0.5 hover:shadow-lg"
                  style={{ background: `linear-gradient(125deg, ${d.bgFrom}, ${d.bgTo})` }}
                >
                  <span className="block font-display font-extrabold text-xl leading-none mb-1" style={{ color: d.accent }}>
                    {eventBigText(d)}
                  </span>
                  <span className="block text-sm font-semibold">{EVENT_TYPE_META[t].label}</span>
                  <span className="block text-[11px] text-white/70">{EVENT_TYPE_META[t].hint}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {msg && <p className={`text-sm font-medium mb-3 ${msg.ok ? "text-green-600" : "text-red-600"}`}>{msg.ok ? msg.text : `⚠ ${msg.text}`}</p>}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line)] py-12 text-center">
          <p className="font-semibold">এখনো কোনো ইভেন্ট নেই</p>
          <p className="text-sm text-[var(--mute)] mt-1">&quot;+ নতুন ইভেন্ট&quot; থেকে শুরু করুন</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((e, i) => {
            const st = eventStatus(e);
            return (
              <li key={e.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--line)] p-3">
                <span
                  className="grid place-items-center w-14 h-14 shrink-0 rounded-xl font-display font-extrabold text-sm text-center leading-tight px-1"
                  style={{ background: `linear-gradient(125deg, ${e.bgFrom}, ${e.bgTo})`, color: e.accent }}
                >
                  {eventBigText(e)}
                </span>
                <div className="flex-1 min-w-[180px]">
                  <p className="font-semibold leading-tight">
                    {e.name}{" "}
                    <span className={`ml-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_UI[st].cls}`}>
                      {STATUS_UI[st].label}
                    </span>
                  </p>
                  <p className="text-xs text-[var(--mute)] mt-0.5 truncate">
                    {EVENT_TYPE_META[e.type].label} · {e.title}
                  </p>
                  {(e.startAt || e.endAt) && (
                    <p className="text-[11px] text-[var(--mute)] mt-0.5">
                      {e.startAt ? fmtDate(e.startAt) : "এখন"} → {e.endAt ? fmtDate(e.endAt) : "চলবে"}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={e.isEnabled}
                    aria-label={`${e.name} ${e.isEnabled ? "বন্ধ করুন" : "চালু করুন"}`}
                    disabled={isPending}
                    onClick={() => persist(items.map((x) => (x.id === e.id ? { ...x, isEnabled: !x.isEnabled } : x)))}
                    className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${e.isEnabled ? "bg-[var(--ink)]" : "bg-[var(--line)]"}`}
                  >
                    <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${e.isEnabled ? "translate-x-5" : ""}`} />
                  </button>
                  <IconBtn label="উপরে" disabled={isPending || i === 0} onClick={() => persist(move(items, i, -1))}>↑</IconBtn>
                  <IconBtn label="নিচে" disabled={isPending || i === items.length - 1} onClick={() => persist(move(items, i, 1))}>↓</IconBtn>
                  <IconBtn label="এডিট" disabled={isPending} onClick={() => setEditing(e)}>✎</IconBtn>
                  <IconBtn
                    label="কপি"
                    disabled={isPending || items.length >= EVENT_MAX_COUNT}
                    onClick={() =>
                      persist(
                        [...items.slice(0, i + 1), { ...e, id: uid(), name: `${e.name} (কপি)`, isEnabled: false }, ...items.slice(i + 1)],
                        "✓ কপি তৈরি হয়েছে (বন্ধ অবস্থায়)",
                      )
                    }
                  >
                    ⧉
                  </IconBtn>
                  <IconBtn
                    label="ডিলিট"
                    danger
                    disabled={isPending}
                    onClick={() => {
                      if (window.confirm(`"${e.name}" ইভেন্টটি ডিলিট করবেন?`))
                        persist(items.filter((x) => x.id !== e.id), "✓ ডিলিট হয়েছে");
                    }}
                  >
                    🗑
                  </IconBtn>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-[var(--mute)] rounded-xl bg-[var(--soft)] p-3 mt-5">
        ⓘ Buy X Get Y, ডিসকাউন্ট, ফ্ল্যাশ সেল ও ফ্রি ডেলিভারি লাইভ থাকলে চেকআউটে আসলেই প্রয়োগ হয়।
        একটি পণ্যে একটি অফার — দুটো ইভেন্টে পড়লে তালিকায় উপরেরটি পাবে। উৎসব/নতুন কালেকশন/কাস্টম শুধু দেখায়।
      </p>
    </div>
  );
}

function move<T>(arr: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function IconBtn({
  children,
  label,
  onClick,
  disabled,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`w-8 h-8 rounded-lg border border-[var(--line)] grid place-items-center text-sm transition disabled:opacity-35 ${
        danger ? "hover:border-red-400 hover:text-red-500" : "hover:border-[var(--ink)]"
      }`}
    >
      {children}
    </button>
  );
}

/* ───────────────────────────── Editor ───────────────────────────── */

type Draft = StoreEvent; // startAt/endAt held as datetime-local strings while editing

function EventEditor({
  event,
  products,
  saving,
  error,
  onCancel,
  onSave,
}: {
  event: StoreEvent;
  products: EventProductOption[];
  saving: boolean;
  error: string;
  onCancel: () => void;
  onSave: (e: StoreEvent) => void;
}) {
  const [form, setForm] = useState<Draft>({ ...event, startAt: toLocalInput(event.startAt), endAt: toLocalInput(event.endAt) });
  const [query, setQuery] = useState("");
  const [localErr, setLocalErr] = useState("");

  function set<K extends keyof Draft>(k: K, v: Draft[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  /** Switch type and take that type's starter copy/colours (admin can edit after) */
  function changeType(t: EventType) {
    const d = newEvent(t, form.id);
    setForm((f) => ({ ...d, id: f.id, isEnabled: f.isEnabled, name: f.name, link: f.link, startAt: f.startAt, endAt: f.endAt, productSlugs: f.productSlugs, appliesTo: f.appliesTo }));
  }

  const bySlug = useMemo(() => new Map(products.map((p) => [p.slug, p])), [products]);
  const selected = form.productSlugs.filter((s) => bySlug.has(s));
  const full = selected.length >= EVENT_MAX_PRODUCTS;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products).slice(0, 60);
  }, [products, query]);

  function toggleProduct(slug: string) {
    if (selected.includes(slug)) set("productSlugs", selected.filter((s) => s !== slug));
    else if (!full) set("productSlugs", [...selected, slug]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setLocalErr("");
    const startAt = fromLocalInput(form.startAt);
    const endAt = fromLocalInput(form.endAt);
    if (startAt && endAt && Date.parse(endAt) <= Date.parse(startAt)) {
      setLocalErr("শেষ সময় শুরুর সময়ের পরে হতে হবে");
      return;
    }
    onSave({ ...form, productSlugs: selected, startAt, endAt });
  }

  const preview: StoreEvent = form;
  const big = eventBigText(preview);
  const tag = eventProductTag(preview);
  const t = form.type;

  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
      <form onSubmit={submit} className="card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button type="button" onClick={onCancel} className="text-sm text-[var(--mute)] hover:text-[var(--ink)]">
              ← সব ইভেন্ট
            </button>
            <h2 className="font-display font-bold text-xl mt-1">ইভেন্ট এডিট</h2>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="sr-only peer" checked={form.isEnabled} onChange={(e) => set("isEnabled", e.target.checked)} />
            <span className={`relative w-11 h-6 rounded-full transition-colors ${form.isEnabled ? "bg-[var(--ink)]" : "bg-[var(--line)]"}`}>
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.isEnabled ? "translate-x-5" : ""}`} />
            </span>
            <span className="text-sm font-medium">{form.isEnabled ? "চালু" : "বন্ধ"}</span>
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="lbl">ইভেন্টের নাম (শুধু অ্যাডমিনের জন্য)</span>
            <input className="inp" maxLength={60} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="ঈদ অফার ২০২৬" />
          </label>
          <label className="block">
            <span className="lbl">ধরন</span>
            <select className="inp" value={t} onChange={(e) => changeType(e.target.value as EventType)}>
              {EVENT_TYPES.map((x) => (
                <option key={x} value={x}>
                  {EVENT_TYPE_META[x].label}
                </option>
              ))}
            </select>
            <span className="text-xs text-[var(--mute)] mt-1 block">ধরন বদলালে লেখা ও রঙ নতুন করে বসবে</span>
          </label>
        </div>

        {/* Type-specific */}
        <fieldset className="rounded-2xl bg-[var(--soft)] p-4">
          <legend className="sub-h !mb-2 px-1">{EVENT_TYPE_META[t].label}</legend>
          {t === "bogo" && (
            <div className="flex flex-wrap items-end gap-3">
              <NumField label="কিনতে হবে" value={form.buyQty} min={1} max={10} onChange={(v) => set("buyQty", v)} />
              <span className="pb-3 font-bold text-[var(--mute)]">+</span>
              <NumField label="ফ্রি পাবে" value={form.getQty} min={1} max={10} onChange={(v) => set("getQty", v)} />
              <button type="button" className="btn-ghost !h-[46px] text-sm" onClick={() => set("title", `${bn(form.buyQty)}টা কিনলে ${bn(form.getQty)}টা ফ্রি!`)}>
                শিরোনাম তৈরি করুন
              </button>
            </div>
          )}
          {(t === "discount" || t === "flash") && (
            <div className="flex flex-wrap items-end gap-3">
              <NumField label="ছাড় (%)" value={form.percent} min={1} max={95} onChange={(v) => set("percent", v)} />
              <button
                type="button"
                className="btn-ghost !h-[46px] text-sm"
                onClick={() => set("title", t === "flash" ? `ফ্ল্যাশ সেল — ${bn(form.percent)}% ছাড়!` : `সব পণ্যে ${bn(form.percent)}% পর্যন্ত ছাড়`)}
              >
                শিরোনাম তৈরি করুন
              </button>
              {t === "flash" && !form.endAt && <p className="text-xs text-amber-600 w-full">ফ্ল্যাশ সেলে শেষ সময় দিন — কাউন্টডাউন দেখাবে</p>}
            </div>
          )}
          {t === "free-delivery" && (
            <NumField label="ন্যূনতম অর্ডার (৳) — ০ মানে সব অর্ডারে" value={form.minAmount} min={0} max={1_000_000} onChange={(v) => set("minAmount", v)} wide />
          )}
          {(t === "bogo" || t === "discount" || t === "flash") && (
            <div className="mt-4">
              <span className="lbl">অফার প্রযোজ্য</span>
              <div className="flex flex-wrap gap-2">
                {([
                  ["all", "সব পণ্যে"],
                  ["selected", "শুধু নিচে বাছাই করা পণ্যে"],
                ] as const).map(([v, label]) => (
                  <label
                    key={v}
                    className={`inline-flex items-center gap-2 h-10 px-3 rounded-xl border text-sm cursor-pointer ${
                      form.appliesTo === v ? "border-[var(--ink)] bg-[var(--bg)] font-semibold" : "border-[var(--line)]"
                    }`}
                  >
                    <input type="radio" name="appliesTo" checked={form.appliesTo === v} onChange={() => set("appliesTo", v)} />
                    {label}
                  </label>
                ))}
              </div>
              {form.appliesTo === "selected" && form.productSlugs.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">নিচে অন্তত একটি পণ্য বাছাই করুন, নাহলে অফার কোনো পণ্যে লাগবে না</p>
              )}
            </div>
          )}
          {(t === "festival" || t === "launch" || t === "custom") && (
            <label className="block">
              <span className="lbl">বড় লেখা (হাইলাইট)</span>
              <input className="inp" maxLength={24} value={form.highlight} onChange={(e) => set("highlight", e.target.value)} placeholder="ঈদ মোবারক / NEW DROP / শুভ নববর্ষ" />
            </label>
          )}
        </fieldset>

        <div className="grid sm:grid-cols-2 gap-4">
          <TextField label="ব্যাজ" max={40} value={form.badge} onChange={(v) => set("badge", v)} />
          <TextField label="শিরোনাম *" max={80} value={form.title} onChange={(v) => set("title", v)} required />
        </div>
        <TextField label="সাবটাইটেল" max={160} value={form.subtitle} onChange={(v) => set("subtitle", v)} />
        <TextField label="শর্তাবলি (ছোট লেখা)" max={200} value={form.terms} onChange={(v) => set("terms", v)} />
        <div className="grid sm:grid-cols-3 gap-4">
          <TextField label="বাটন টেক্সট" max={30} value={form.buttonText} onChange={(v) => set("buttonText", v)} />
          <TextField label="বাটন লিঙ্ক (/ দিয়ে শুরু)" max={200} value={form.link} onChange={(v) => set("link", v)} placeholder="/shop" />
          <TextField label="পণ্যের ট্যাগ" max={24} value={form.productTag} onChange={(v) => set("productTag", v)} placeholder={eventProductTag({ ...form, productTag: "" })} />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="lbl">শুরু <span className="font-normal text-[var(--mute)]">(খালি = এখনই)</span></span>
            <input type="datetime-local" className="inp" value={form.startAt} onChange={(e) => set("startAt", e.target.value)} />
          </label>
          <label className="block">
            <span className="lbl">শেষ <span className="font-normal text-[var(--mute)]">(দিলে কাউন্টডাউন, শেষে নিজে লুকাবে)</span></span>
            <input type="datetime-local" className="inp" value={form.endAt} onChange={(e) => set("endAt", e.target.value)} />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {([
            ["bgFrom", "ব্যাকগ্রাউন্ড ১"],
            ["bgTo", "ব্যাকগ্রাউন্ড ২"],
            ["accent", "হাইলাইট রঙ"],
          ] as const).map(([key, label]) => (
            <label key={key} className="block">
              <span className="lbl">{label}</span>
              <div className="flex items-center gap-2">
                <input type="color" value={form[key]} onChange={(e) => set(key, e.target.value)} className="w-9 h-9 shrink-0 rounded-lg border border-[var(--line)] cursor-pointer p-0.5 bg-transparent" />
                <input className="inp flex-1 min-w-0 mono text-xs" value={form[key]} onChange={(e) => set(key, e.target.value)} />
              </div>
            </label>
          ))}
        </div>

        {/* Products */}
        <fieldset>
          <legend className="sub-h">
            ইভেন্টের পণ্য{" "}
            <span className="font-normal text-xs text-[var(--mute)]">
              ({bn(selected.length)}/{bn(EVENT_MAX_PRODUCTS)}) — হোমপেজে প্রথম {bn(EVENT_SHOWCASE_PRODUCTS)}টা দেখাবে
              {form.appliesTo === "selected" && (t === "bogo" || t === "discount" || t === "flash")
                ? "; অফার শুধু এই পণ্যগুলোতে লাগবে"
                : `; না দিলে বড় "${big}" ডিজাইন দেখাবে`}
            </span>
          </legend>
          {selected.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {selected.map((slug, i) => {
                const p = bySlug.get(slug)!;
                return (
                  <span key={slug} className="inline-flex items-center gap-2 h-9 pl-1 pr-2 rounded-xl border border-[var(--line)] bg-[var(--soft)] text-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.image ? <img src={p.image} alt="" className="w-7 h-7 rounded-lg object-cover" /> : <span className="w-7 h-7 rounded-lg bg-[var(--line)]" />}
                    <span className="text-xs text-[var(--mute)]">{bn(i + 1)}.</span>
                    <span className="max-w-[140px] truncate">{p.name}</span>
                    <button type="button" aria-label={`Remove ${p.name}`} className="text-[var(--mute)] hover:text-[var(--ink)]" onClick={() => toggleProduct(slug)}>✕</button>
                  </span>
                );
              })}
            </div>
          )}
          <input className="inp !h-10 text-sm mb-2" placeholder="পণ্য খুঁজুন…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search products" />
          <div className="max-h-64 overflow-y-auto rounded-xl border border-[var(--line)] divide-y divide-[var(--line)]">
            {filtered.length === 0 && <p className="p-4 text-sm text-[var(--mute)]">কোনো পণ্য পাওয়া যায়নি</p>}
            {filtered.map((p) => {
              const on = selected.includes(p.slug);
              return (
                <label key={p.slug} className={`flex items-center gap-3 px-3 py-2 text-sm ${!on && full ? "opacity-45 cursor-not-allowed" : "cursor-pointer hover:bg-[var(--soft)]"}`}>
                  <input type="checkbox" checked={on} disabled={!on && full} onChange={() => toggleProduct(p.slug)} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image ? <img src={p.image} alt="" className="w-9 h-9 rounded-lg object-cover bg-[var(--soft)]" /> : <span className="w-9 h-9 rounded-lg bg-[var(--soft)]" />}
                  <span className="flex-1 min-w-0 truncate">{p.name}</span>
                  <span className="text-xs text-[var(--mute)] shrink-0">BDT {p.price.toLocaleString("en-US")}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {(localErr || error) && <p className="text-sm text-red-600 font-medium">⚠ {localErr || error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onCancel}>বাতিল</button>
          <button type="submit" disabled={saving} className="btn-solid disabled:opacity-40">
            {saving ? "সংরক্ষণ হচ্ছে…" : "ইভেন্ট সংরক্ষণ করুন"}
          </button>
        </div>
      </form>

      {/* Live preview */}
      <div className="xl:sticky xl:top-24">
        <p className="sub-h">প্রিভিউ</p>
        <div className="relative overflow-hidden rounded-3xl p-6 text-white" style={{ background: `linear-gradient(125deg, ${form.bgFrom}, ${form.bgTo})` }}>
          <div className="absolute -top-16 -right-10 w-48 h-48 rounded-full blur-3xl opacity-40" style={{ background: form.accent }} aria-hidden="true" />
          <div className="relative">
            {form.badge && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 ring-1 ring-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: form.accent }} />
                {form.badge}
              </span>
            )}
            <p className="my-4 inline-block rounded-xl px-3 py-1.5 font-display font-extrabold text-3xl text-black" style={{ background: form.accent }}>
              {big}
            </p>
            <p className="font-display font-extrabold text-2xl leading-tight mb-1">{form.title || "শিরোনাম"}</p>
            {form.subtitle && <p className="text-white/80 text-xs mb-4">{form.subtitle}</p>}
            <span className="inline-flex h-9 items-center px-4 rounded-lg text-black text-xs font-bold" style={{ background: form.accent }}>
              {form.buttonText || "বাটন"} →
            </span>
            {selected.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5 mt-4">
                {selected.map((slug) => {
                  const p = bySlug.get(slug)!;
                  return (
                    <div key={slug} className="relative aspect-[4/5] rounded-lg overflow-hidden bg-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.image && <img src={p.image} alt="" className="w-full h-full object-cover" />}
                      <span className="absolute top-1 left-1 rounded-full px-1.5 text-[8px] font-extrabold text-black" style={{ background: form.accent }}>
                        {tag}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <p className="text-xs text-[var(--mute)] mt-2">হোমপেজে আসল ডিজাইন আরও বড় ও বিস্তারিত দেখাবে।</p>
      </div>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  max,
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="lbl">{label}</span>
      <input className="inp" maxLength={max} required={required} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function NumField({
  label,
  value,
  min,
  max,
  onChange,
  wide,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  wide?: boolean;
}) {
  return (
    <label className="block">
      <span className="lbl">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        className={`inp text-center ${wide ? "!w-48" : "!w-24"}`}
        value={value}
        onChange={(e) => onChange(Math.min(max, Math.max(min, Math.floor(Number(e.target.value)) || min)))}
      />
    </label>
  );
}
