import { getProducts } from "@/db/actions/product.action";
import { EVENT_MAX_ON_HOME, EVENT_SHOWCASE_PRODUCTS, isEventLive } from "@/db/events";
import { getEvents } from "@/db/events.server";
import EventBanner from "./EventBanner";

/**
 * Live events from Admin → Content → Events, in the admin's order.
 * The home page re-renders every 60 s, so events appear/disappear on schedule.
 */
export default async function Events() {
  const live = (await getEvents()).filter((e) => isEventLive(e)).slice(0, EVENT_MAX_ON_HOME);
  if (!live.length) return null;

  const productsPerEvent = await Promise.all(
    live.map((e) => {
      const slugs = e.productSlugs.slice(0, EVENT_SHOWCASE_PRODUCTS);
      return slugs.length ? getProducts({ slugs, limit: EVENT_SHOWCASE_PRODUCTS }) : Promise.resolve([]);
    }),
  );

  return (
    <section id="events" aria-label="অফার ও ইভেন্ট" className="max-w-7xl mx-auto px-4 sm:px-6 mt-10 sm:mt-14 space-y-6 sm:space-y-8">
      {live.map((event, i) => (
        <EventBanner key={event.id} event={event} products={productsPerEvent[i]} priority={i === 0} />
      ))}
    </section>
  );
}
