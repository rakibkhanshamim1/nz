// Bearer-token auth for the mobile app. Login is always optional — guests can browse and order.
import { NextRequest } from "next/server";
import { signPayload, verifyPayload } from "@/app/utils/session";
import dbConnect from "@/db/connect/dbConnect";
import User from "@/db/models/User";

interface AppTokenPayload {
  userId: string;
  /** Keeps app tokens and website session cookies from being used as each other */
  aud: "app";
  exp: number;
}

const TOKEN_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function signAppToken(userId: string): string {
  return signPayload<AppTokenPayload>({ userId, aud: "app", exp: Date.now() + TOKEN_DURATION_MS });
}

/** The signed-in, active user for this request, or null (guest / bad or expired token). */
export async function getAppUser(req: NextRequest) {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const payload = verifyPayload<AppTokenPayload>(header.slice(7));
  if (!payload || payload.aud !== "app") return null;
  await dbConnect();
  const user = await User.findById(payload.userId);
  return user && user.isActive ? user : null;
}
