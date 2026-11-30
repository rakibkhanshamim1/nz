import { NextRequest } from "next/server";
import dbConnect from "@/db/connect/dbConnect";
import Otp from "@/db/models/OTP";
import { BD_PHONE_REGEX, normalizeBDPhone } from "@/app/utils/phone";
import { fail, ok, readJson, route, text } from "../../_lib/http";
import { sendOtp } from "@/app/lib/sms";
import { allow, clientIp, DAY, HOUR } from "../../_lib/rateLimit";

const SEND_FAILED = "SMS পাঠানো যায়নি। পরে আবার চেষ্টা করুন।";
const TOO_MANY = "অনেকবার চেষ্টা করা হয়েছে। পরে আবার চেষ্টা করুন।";

/**
 * Sends a login code to the app user's phone. The caller chooses only the number: the code and the
 * message are made here, and every send is limited so the endpoint can't be used to burn SMS credit.
 */
export const POST = route(async (req: NextRequest) => {
  const body = await readJson(req);
  const phone = normalizeBDPhone(text(body.phone, 20));
  if (!BD_PHONE_REGEX.test(phone)) return fail("বৈধ বাংলাদেশি মোবাইল নম্বর দিন (01XXXXXXXXX)");

  await dbConnect();
  // Order matters: a request refused by an earlier limit doesn't use up the later ones
  if (!(await allow(`otp-ip:${clientIp(req)}`, 20, HOUR))) return fail(TOO_MANY, 429);
  if (!(await allow(`otp-cooldown:${phone}`, 1, 60))) return fail("অনুগ্রহ করে ৬০ সেকেন্ড পরে আবার চেষ্টা করুন", 429);
  if (!(await allow(`otp-phone:${phone}`, 5, DAY))) return fail(TOO_MANY, 429);
  // Hard ceiling on what one day can cost, whoever is asking
  if (!(await allow("otp-all", Number(process.env.APP_OTP_DAILY_LIMIT) || 300, DAY))) {
    console.error("[app otp] daily SMS limit reached");
    return fail(SEND_FAILED, 429);
  }

  const issued = await Otp.issue(phone);
  if ("error" in issued) return fail(`অনুগ্রহ করে ${issued.retryAfterSeconds} সেকেন্ড পরে আবার চেষ্টা করুন`, 429);

  try {
    await sendOtp(phone, issued.code);
  } catch (error) {
    console.error("[app otp] SMS send failed:", (error as Error).message);
    // A code that definitely wasn't sent shouldn't block the next try
    // (after a timeout it may still arrive, so that one is kept)
    if ((error as Error).name !== "TimeoutError") await Otp.deleteOne({ phone, purpose: "login" });
    return fail(SEND_FAILED, 502);
  }

  return ok({ phone });
});
