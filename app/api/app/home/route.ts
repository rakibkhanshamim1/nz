import dbConnect from "@/db/connect/dbConnect";
import Product from "@/db/models/Product";
import { publishedProductFilter } from "@/db/utils/productVisibility";
import { getEvents } from "@/db/events.server";
import { isEventLive } from "@/db/events";
import { getContent } from "@/db/content.server";
import { getContactSettings, getMaintenanceStatus, getStoreSettings } from "@/db/settings.server";
import { PRODUCT_CARD_FIELDS, productCard } from "../_lib/serialize";
import { ok, route } from "../_lib/http";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await dbConnect();

  const published = publishedProductFilter();
  const select = (filter: Record<string, unknown>) =>
    Product.find({ ...published, ...filter }).sort({ createdAt: -1 }).limit(10).select(PRODUCT_CARD_FIELDS).lean();

  const [featured, newest, events, saleBanner, settings, contact, maintenance] = await Promise.all([
    select({ isFeatured: true }),
    select({}),
    getEvents(),
    getContent("sale-banner"),
    getStoreSettings(),
    getContactSettings(),
    getMaintenanceStatus(),
  ]);

  const popular = (featured.length ? featured : newest).map(productCard);

  return ok({
    popular,
    newArrivals: newest.map(productCard),
    saleBanner: saleBanner.isEnabled
      ? {
          badge: saleBanner.badge,
          title: saleBanner.title,
          subtitle: saleBanner.subtitle,
          buttonText: saleBanner.buttonText,
        }
      : null,
    events: events
      .filter((e) => isEventLive(e))
      .slice(0, 3)
      .map((e) => ({
        id: e.id,
        badge: e.badge,
        title: e.title,
        subtitle: e.subtitle,
        buttonText: e.buttonText,
        productSlugs: e.productSlugs,
      })),
    store: {
      name: settings.store.name,
      phone: contact.phone || settings.store.supportPhone,
      whatsapp: contact.whatsapp,
      email: settings.store.supportEmail || contact.supportEmail,
      address: contact.address || settings.store.address,
      businessHours: contact.businessHours,
      facebook: contact.facebook,
      instagram: contact.instagram,
    },
    maintenance: maintenance.enabled ? maintenance.message : null,
  });
});
