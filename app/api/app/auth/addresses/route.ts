import { NextRequest } from "next/server";
import { getAppUser } from "../../_lib/appAuth";
import { userJson } from "../../_lib/serialize";
import { fail, ok, readJson, route } from "../../_lib/http";
import { readAddress } from "./address";

const MAX_ADDRESSES = 10;

export const POST = route(async (req: NextRequest) => {
  const user = await getAppUser(req);
  if (!user) return fail("আবার লগইন করুন", 401);

  const parsed = readAddress(await readJson(req));
  if ("error" in parsed) return fail(parsed.error);

  user.addresses ??= [];
  if (user.addresses.length >= MAX_ADDRESSES) return fail("সর্বোচ্চ ১০টি ঠিকানা রাখা যাবে");
  const isDefault = parsed.isDefault || user.addresses.length === 0;
  if (isDefault) user.addresses.forEach((a) => (a.isDefault = false));
  user.addresses.push({ ...parsed, isDefault });
  await user.save();
  return ok(userJson(user), 201);
});
