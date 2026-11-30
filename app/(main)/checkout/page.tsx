import { getUser } from "@/app/utils/getUser";
import { getStoreSettings } from "@/db/settings.server";
import CheckoutClient from "./_component/CheckoutClient";
import { isEventLive } from "@/db/events";
import { getEvents } from "@/db/events.server";
import { isPricingEvent } from "@/db/eventPricing";

export const metadata = {
  title: "Checkout – Neeshanz",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const [user, { delivery }, events] = await Promise.all([getUser(), getStoreSettings(), getEvents()]);
  // Only live events that change prices; the server re-checks everything when the order is placed
  const offerEvents = events.filter((e) => isEventLive(e) && isPricingEvent(e));

  const prefill = user
    ? {
        name: user.name ?? "",
        phone: user.phone ?? "",
        email: user.email ?? "",
      }
    : null;

  return <CheckoutClient prefill={prefill} delivery={delivery} offerEvents={offerEvents} />;
}
