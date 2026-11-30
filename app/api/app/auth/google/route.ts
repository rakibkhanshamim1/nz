import { NextRequest } from "next/server";
import dbConnect from "@/db/connect/dbConnect";
import User, { BD_PHONE_REGEX, normalizeBDPhone } from "@/db/models/User";
import { findOrCreateGoogleUser } from "@/db/googleSignup";
import { readAppGrant } from "@/app/utils/googleAuth";
import { signAppToken } from "../../_lib/appAuth";
import { userJson } from "../../_lib/serialize";
import { fail, ok, readJson, route, text } from "../../_lib/http";

/** Last step of the app's "Continue with Google": swaps the code for an app login. */
export const POST = route(async (req: NextRequest) => {
  const body = await readJson(req);
  const grant = readAppGrant(text(body.code, 4000), text(body.verifier, 200));
  if (!grant) return fail("সময় শেষ হয়ে গেছে। আবার Google দিয়ে লগইন করুন।", 400);

  const phone = normalizeBDPhone(text(body.phone, 20));
  await dbConnect();

  let user = grant.userId ? await User.findById(grant.userId) : await User.findOne({ googleId: grant.profile?.sub });

  if (!user) {
    if (!grant.profile) return fail("অ্যাকাউন্ট পাওয়া যায়নি", 404);
    // A new customer: every account needs a phone number
    if (!text(body.phone, 20)) return ok({ needPhone: true });
    if (!BD_PHONE_REGEX.test(phone)) return fail("বৈধ বাংলাদেশি মোবাইল নম্বর দিন (01XXXXXXXXX)");
    const result = await findOrCreateGoogleUser(grant.profile, phone);
    if ("error" in result) return fail(result.error as string);
    user = result.user;
  }

  if (!user.isActive) return fail("এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।", 403);
  return ok({ token: signAppToken(String(user._id)), user: userJson(user) });
});
