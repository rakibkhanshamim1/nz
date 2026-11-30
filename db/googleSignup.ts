import User from "@/db/models/User";
import type { PendingGoogleUser } from "@/app/utils/googleAuth";

/**
 * Finds or creates the account for a Google user who has now typed a phone number.
 * Expects an open database connection and an already validated, normalized phone.
 * Deliberately not a "use server" file: it trusts `pending`, so browsers must not call it.
 */
export async function findOrCreateGoogleUser(pending: PendingGoogleUser, phone: string) {
  // Signed up in another tab already → just log in
  let user = await User.findOne({ googleId: pending.sub });

  if (!user) {
    // Without OTP we can't prove they own an existing account's number, so never attach to it
    if (await User.exists({ phone })) {
      return {
        error:
          "এই নম্বরে আগে থেকেই একটি অ্যাকাউন্ট আছে। অন্য নম্বর দিন, অথবা মোবাইল নম্বর ও OTP দিয়ে লগইন করুন।",
      } as const;
    }

    const emailFree = !!pending.email && !(await User.exists({ email: pending.email }));

    try {
      user = await User.create({
        phone,
        isPhoneVerified: false,
        googleId: pending.sub,
        ...(emailFree ? { email: pending.email, isEmailVerified: true } : {}),
        ...(pending.name && pending.name.trim().length >= 2 ? { name: pending.name.trim() } : {}),
        ...(pending.picture ? { profileImage: pending.picture } : {}),
        lastLogin: new Date(),
      });
    } catch (err) {
      if ((err as { code?: number })?.code === 11000) {
        return { error: "এই নম্বরে আগে থেকেই একটি অ্যাকাউন্ট আছে। অন্য নম্বর দিন।" } as const;
      }
      console.error("[googleSignup]", err);
      return { error: "অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।" } as const;
    }
  }

  if (!user.isActive) return { error: "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।" } as const;
  return { user } as const;
}
