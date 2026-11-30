import { getPaymentMethods } from "@/lib/paymentConfig";
import { ok, route } from "../_lib/http";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const methods = await getPaymentMethods();
  // The app is black and white only, so brand colours are left out
  return ok({
    methods: methods.map(({ id, name, type, number, instructions }) => ({ id, name, type, number, instructions })),
  });
});
