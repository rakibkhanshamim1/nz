import { BD_PHONE_REGEX, normalizeBDPhone } from "@/app/utils/phone";
import { text } from "../../_lib/http";

export function readAddress(body: Record<string, unknown>) {
  const value = {
    label: text(body.label, 50) || "Home",
    name: text(body.name, 50),
    phone: normalizeBDPhone(text(body.phone, 20)),
    address: text(body.address, 500),
    district: text(body.district, 80),
    city: text(body.city, 80),
    isDefault: body.isDefault === true,
  };
  if (value.name.length < 2) return { error: "নাম দিন" };
  if (!BD_PHONE_REGEX.test(value.phone)) return { error: "বৈধ বাংলাদেশি ফোন নম্বর দিন" };
  if (!value.district) return { error: "জেলা নির্বাচন করুন" };
  if (!value.address) return { error: "ঠিকানা দিন" };
  return value;
}
