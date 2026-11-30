import { NextRequest } from "next/server";
import dbConnect from "@/db/connect/dbConnect";
import Otp from "@/db/models/OTP";
import User, { BD_PHONE_REGEX, normalizeBDPhone } from "@/db/models/User";
import { signAppToken } from "../../_lib/appAuth";
import { userJson } from "../../_lib/serialize";
import { allow, clientIp, HOUR } from "../../_lib/rateLimit";
import { fail, ok, readJson, route, text } from "../../_lib/http";

const MESSAGES = {
  not_found: "কোনো OTP পাওয়া যায়নি। আবার কোড পাঠান।",
  expired: "OTP মেয়াদ শেষ হয়ে গেছে। আবার কোড পাঠান।",
  too_many_attempts: "অনেকবার ভুল কোড দেওয়া হয়েছে। আবার কোড পাঠান।",
  invalid: "কোডটি সঠিক নয়। আবার চেষ্টা করুন।",
} as const;

/** Login and registration are one step, like the website: a verified phone finds or creates the user. */
export const POST = route(async (req: NextRequest) => {
  const body = await readJson(req);
  const phone = normalizeBDPhone(text(body.phone, 20));
  const code = text(body.otp, 6);
  if (!BD_PHONE_REGEX.test(phone)) return fail("অবৈধ মোবাইল নম্বর");
  if (!/^\d{6}$/.test(code)) return fail("৬ সংখ্যার কোড দিন");

  await dbConnect();
  // Stops code guessing, including many guesses sent at the same moment
  if (!(await allow(`verify-ip:${clientIp(req)}`, 60, HOUR)) || !(await allow(`verify-phone:${phone}`, 10, HOUR / 4)))
    return fail("অনেকবার চেষ্টা করা হয়েছে। পরে আবার চেষ্টা করুন।", 429);
  const result = await Otp.verify(phone, code);
  if (!result.ok) return fail(MESSAGES[result.reason]);

  const user = await User.findOrCreateByPhone(phone);
  if (!user.isActive) return fail("এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।", 403);

  return ok({ token: signAppToken(String(user._id)), user: userJson(user) });
});
