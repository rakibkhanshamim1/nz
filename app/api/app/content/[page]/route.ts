import { NextRequest } from "next/server";
import dbConnect from "@/db/connect/dbConnect";
import Faq from "@/db/models/Faq";
import ContentModel from "@/db/models/Content";
import { getContent } from "@/db/content.server";
import { fail, ok, route } from "../../_lib/http";

export const dynamic = "force-dynamic";

const strip = (html: string) =>
  html
    .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

type Section = { title: string; body: string };

/** Info pages as plain titled sections, filled from the same content the admin edits for the website. */
export const GET = route(async (_req: NextRequest, { params }: { params: { page: string } }) => {
  await dbConnect();
  const page = params.page;
  let sections: Section[] = [];

  if (page === "about") {
    const c = await getContent("about");
    sections = [
      { title: c.heroTagline, body: c.heroSubtitle },
      c.show_story ? { title: c.storyTitle, body: c.storyBody } : null,
      c.show_missionQuote ? { title: c.missionAuthor, body: c.missionQuote } : null,
    ].filter((s): s is Section => Boolean(s?.body));
  } else if (page === "delivery") {
    const c = await getContent("delivery-exchange");
    sections = [
      { title: "ডেলিভারি", body: c.paragraph1 },
      { title: "এক্সচেঞ্জ", body: c.paragraph2 },
    ];
  } else if (page === "return-policy" || page === "privacy" || page === "terms") {
    // Only text the admin actually saved — the built-in defaults are placeholders
    const doc = await ContentModel.findOne({ slug: page }).select("data").lean();
    const body = strip(String(doc?.data?.body ?? ""));
    sections = body ? [{ title: "", body }] : [];
  } else if (page === "faq") {
    const faqs = await Faq.find({ isPublished: true }).sort({ order: 1, createdAt: 1 }).lean();
    sections = faqs.map((f) => ({ title: f.question, body: f.answer }));
  } else {
    return fail("পেজটি পাওয়া যায়নি", 404);
  }

  return ok({ sections });
});
