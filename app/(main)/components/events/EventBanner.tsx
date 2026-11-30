import Link from "next/link";
import type { ProductCardData } from "@/db/actions/product.action";
import { bn, eventBigText, eventProductTag, eventSummary, type StoreEvent } from "@/db/events";
import ReusableImage from "../hero/ReusableImage";
import ScrollReveal from "../ScrollReveal";
import SaleBannerCountdown from "../salebanner/SaleBannerCountdown";

/** One home page event: copy + type-specific visual + optional product picks. */
export default function EventBanner({
  event,
  products,
  priority = false,
}: {
  event: StoreEvent;
  products: ProductCardData[];
  priority?: boolean;
}) {
  const tag = eventProductTag(event);
  const summary = eventSummary(event);
  const big = eventBigText(event);

  return (
    <ScrollReveal variant="zoom">
      <div
        className="relative overflow-hidden rounded-[28px] text-white shadow-[0_40px_80px_-40px_rgba(0,0,0,0.6)]"
        style={{ background: `linear-gradient(125deg, ${event.bgFrom}, ${event.bgTo})` }}
      >
        {/* Decoration: soft accent glows + dotted texture */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 -right-16 w-72 h-72 rounded-full blur-3xl opacity-40" style={{ background: event.accent }} />
          <div className="absolute -bottom-28 -left-10 w-64 h-64 rounded-full blur-3xl opacity-25" style={{ background: event.accent }} />
          <div
            className="absolute inset-0 opacity-[0.07]"
            style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "18px 18px" }}
          />
        </div>

        <div
          className={`relative grid gap-8 lg:gap-10 p-6 sm:p-10 lg:p-12 items-center ${
            products.length ? "lg:grid-cols-[1fr_1.05fr]" : "lg:grid-cols-[1.2fr_1fr]"
          }`}
        >
          {/* ── Copy ── */}
          <div>
            {event.badge && (
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/20 px-3 py-1 text-xs sm:text-sm font-semibold backdrop-blur">
                <span className="relative flex w-2 h-2">
                  <span className="absolute inset-0 rounded-full animate-ping opacity-75" style={{ background: event.accent }} />
                  <span className="relative w-2 h-2 rounded-full" style={{ background: event.accent }} />
                </span>
                {event.badge}
              </span>
            )}

            <div className="mt-5 mb-5" aria-hidden="true">
              <EventMark event={event} />
            </div>

            <h2 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl leading-[1.1] tracking-tight mb-3">
              {event.title}
            </h2>
            {event.subtitle && <p className="text-white/80 text-sm sm:text-base max-w-md mb-6">{event.subtitle}</p>}

            {event.endAt && (
              <div className="mb-1">
                <p className="text-xs font-semibold uppercase tracking-[.18em] text-white/60 mb-2">
                  {event.type === "flash" ? "⚡ শেষ হতে বাকি" : "অফার শেষ হতে বাকি"}
                </p>
                <SaleBannerCountdown deadline={event.endAt} />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={event.link || "/shop"}
                className="group inline-flex h-12 items-center gap-2 px-7 rounded-xl font-bold text-black transition hover:brightness-95 active:scale-[0.98]"
                style={{ background: event.accent }}
              >
                {event.buttonText || "বিস্তারিত দেখুন"}
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
              </Link>
              {summary && <span className="text-xs sm:text-sm text-white/70">{summary}</span>}
            </div>

            {event.terms && (
              <p className="mt-5 flex items-start gap-1.5 text-[11px] sm:text-xs text-white/55 max-w-md">
                <svg className="w-3.5 h-3.5 shrink-0 mt-px" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v5M12 8h.01" />
                </svg>
                {event.terms}
              </p>
            )}
          </div>

          {/* ── Event products, or a big decorative mark when none are picked ── */}
          {products.length ? (
            <ul
              className="-mx-6 px-6 sm:mx-0 sm:px-0 flex sm:grid sm:grid-cols-2 gap-3 sm:gap-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory pb-1 [scrollbar-width:none]"
              aria-label="অফারের পণ্য"
            >
              {products.map((p, i) => (
                <li key={p._id} className="snap-start shrink-0 w-[46%] sm:w-auto">
                  <Link
                    href={`/product/${p.slug}`}
                    className="group block rounded-2xl bg-white/10 ring-1 ring-white/15 p-2 backdrop-blur transition hover:bg-white/15 hover:-translate-y-0.5"
                  >
                    <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-white/10">
                      <div className="absolute inset-0 transition-transform duration-700 group-hover:scale-105">
                        <ReusableImage
                          src={p.images[0]}
                          fallbackSrc={p.images[1]}
                          alt={p.name}
                          fill
                          priority={priority && i < 2}
                          sizes="(min-width: 1024px) 260px, (min-width: 640px) 40vw, 46vw"
                          className="object-cover"
                          skeletonClassName="bg-white/10"
                        />
                      </div>
                      <span
                        className="absolute top-2 left-2 rounded-full px-2.5 py-1 text-[11px] font-extrabold text-black shadow"
                        style={{ background: event.accent }}
                      >
                        {tag}
                      </span>
                    </div>
                    <div className="px-1 pt-2 pb-1">
                      <p className="text-sm font-semibold leading-snug line-clamp-1">{p.name}</p>
                      <p className="text-xs text-white/70 mt-0.5">
                        BDT {p.salePrice.toLocaleString("en-US")}
                        {p.regularPrice > p.salePrice && (
                          <span className="ml-1.5 line-through text-white/40">{p.regularPrice.toLocaleString("en-US")}</span>
                        )}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div aria-hidden="true" className="hidden lg:flex relative h-72 items-center justify-center">
              <div
                className="absolute w-64 h-64 rounded-full border-2 border-dashed opacity-30 animate-[spin_30s_linear_infinite]"
                style={{ borderColor: event.accent }}
              />
              <div className="relative text-center px-4">
                <p
                  className={`font-display font-extrabold leading-none tracking-tighter ${
                    big.length > 6 ? "text-5xl" : "text-[7rem]"
                  }`}
                  style={{ color: event.accent }}
                >
                  {big}
                </p>
                {(event.type === "bogo" || event.type === "free-delivery") && (
                  <p className="font-display font-extrabold text-2xl tracking-[.3em] mt-1">
                    {event.type === "bogo" ? "ফ্রি" : "ডেলিভারি"}
                  </p>
                )}
                {(event.type === "discount" || event.type === "flash") && (
                  <p className="font-display font-extrabold text-2xl tracking-[.3em] mt-1">ছাড়</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </ScrollReveal>
  );
}

/** The type-specific lockup above the title */
function EventMark({ event }: { event: StoreEvent }) {
  switch (event.type) {
    case "bogo":
      return (
        <div className="flex items-center gap-2.5 sm:gap-3">
          <Tile value={bn(event.buyQty)} label="কিনুন" />
          <span className="font-display font-extrabold text-3xl sm:text-4xl text-white/70">+</span>
          <Tile value={bn(event.getQty)} label="ফ্রি" accent={event.accent} />
          <Icon name="gift" color={event.accent} className="w-9 h-9 sm:w-11 sm:h-11 ml-1 -rotate-12" />
        </div>
      );
    case "discount":
    case "flash":
      return (
        <div className="flex items-center gap-3">
          {event.type === "flash" && <Icon name="bolt" color={event.accent} className="w-10 h-10 sm:w-12 sm:h-12" />}
          <Tile value={`${bn(event.percent)}%`} label="ছাড়" accent={event.accent} wide />
        </div>
      );
    case "free-delivery":
      return (
        <div className="flex items-center gap-3">
          <span className="grid place-items-center w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-2xl" style={{ background: event.accent }}>
            <Icon name="truck" color="#000" className="w-9 h-9 sm:w-11 sm:h-11" />
          </span>
          <div>
            <p className="font-display font-extrabold text-2xl sm:text-3xl leading-none">ফ্রি ডেলিভারি</p>
            <p className="text-sm text-white/70 mt-1">
              {event.minAmount > 0 ? `৳${bn(event.minAmount)}+ অর্ডারে` : "সব অর্ডারে"}
            </p>
          </div>
        </div>
      );
    default:
      return (
        <div className="flex items-center gap-3">
          <Icon
            name={event.type === "festival" ? "moon" : "sparkle"}
            color={event.accent}
            className="w-10 h-10 sm:w-12 sm:h-12 shrink-0"
          />
          <span
            className="inline-block rounded-2xl px-4 py-2 font-display font-extrabold text-2xl sm:text-3xl text-black leading-tight"
            style={{ background: event.accent }}
          >
            {event.highlight || "অফার"}
          </span>
        </div>
      );
  }
}

function Tile({ value, label, accent, wide }: { value: string; label: string; accent?: string; wide?: boolean }) {
  return (
    <div
      className={`grid place-items-center h-[76px] sm:h-[88px] rounded-2xl ${wide ? "px-5" : "w-[68px] sm:w-20"} ${
        accent ? "text-black shadow-lg" : "bg-white/10 ring-1 ring-white/25"
      }`}
      style={accent ? { background: accent } : undefined}
    >
      <span className="font-display font-extrabold text-4xl sm:text-5xl leading-none">{value}</span>
      <span className={`text-[11px] sm:text-xs font-bold -mt-1 ${accent ? "text-black/75" : "text-white/75"}`}>{label}</span>
    </div>
  );
}

const ICONS = {
  gift: "M3 8h18v4H3zM12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7l1-8z",
  truck: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5zM17 3l.6 1.4L19 5l-1.4.6L17 7l-.6-1.4L15 5l1.4-.6z",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
} as const;

function Icon({ name, color, className }: { name: keyof typeof ICONS; color: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}
