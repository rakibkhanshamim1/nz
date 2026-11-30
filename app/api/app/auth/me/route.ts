import { NextRequest } from "next/server";
import User from "@/db/models/User";
import { getAppUser } from "../../_lib/appAuth";
import { userJson } from "../../_lib/serialize";
import { fail, ok, readJson, route, text } from "../../_lib/http";

export const dynamic = "force-dynamic";

export const GET = route(async (req: NextRequest) => {
  const user = await getAppUser(req);
  return user ? ok(userJson(user)) : fail("আবার লগইন করুন", 401);
});

export const PATCH = route(async (req: NextRequest) => {
  const user = await getAppUser(req);
  if (!user) return fail("আবার লগইন করুন", 401);

  const body = await readJson(req);
  const name = text(body.name, 50);
  const email = text(body.email, 100).toLowerCase();
  if (name && name.length < 2) return fail("নাম কমপক্ষে ২ অক্ষরের হতে হবে");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("সঠিক ইমেইল দিন");
  if (email && (await User.exists({ email, _id: { $ne: user._id } })))
    return fail("এই ইমেইল অন্য অ্যাকাউন্টে ব্যবহার হচ্ছে");

  // The schema setters turn "" into undefined, which removes the field
  if (typeof body.name === "string") user.name = name;
  if (typeof body.email === "string" && email !== (user.email ?? "")) {
    user.email = email;
    user.isEmailVerified = false;
  }
  await user.save();
  return ok(userJson(user));
});
