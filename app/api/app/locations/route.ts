import { districts, divisions, upazilas } from "@/data/bd-locations";
import { ok } from "../_lib/http";

export async function GET() {
  return ok({ divisions, districts, upazilas });
}
