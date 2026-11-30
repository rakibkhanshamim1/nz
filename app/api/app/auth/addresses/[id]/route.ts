import { NextRequest } from "next/server";
import { getAppUser } from "../../../_lib/appAuth";
import { userJson } from "../../../_lib/serialize";
import { fail, ok, readJson, route } from "../../../_lib/http";
import { readAddress } from "../address";

type Ctx = { params: { id: string } };

export const PUT = route(async (req: NextRequest, { params }: Ctx) => {
  const user = await getAppUser(req);
  if (!user) return fail("আবার লগইন করুন", 401);
  const target = user.addresses?.find((a) => String(a._id) === params.id);
  if (!target) return fail("ঠিকানা পাওয়া যায়নি", 404);

  const parsed = readAddress(await readJson(req));
  if ("error" in parsed) return fail(parsed.error);
  if (parsed.isDefault) user.addresses!.forEach((a) => (a.isDefault = false));
  Object.assign(target, parsed, { isDefault: parsed.isDefault || target.isDefault });
  await user.save();
  return ok(userJson(user));
});

export const DELETE = route(async (req: NextRequest, { params }: Ctx) => {
  const user = await getAppUser(req);
  if (!user) return fail("আবার লগইন করুন", 401);
  const index = user.addresses?.findIndex((a) => String(a._id) === params.id) ?? -1;
  if (index < 0) return fail("ঠিকানা পাওয়া যায়নি", 404);

  const [removed] = user.addresses!.splice(index, 1);
  if (removed.isDefault && user.addresses![0]) user.addresses![0].isDefault = true;
  await user.save();
  return ok(userJson(user));
});
