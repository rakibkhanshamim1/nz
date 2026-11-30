import { NextRequest } from "next/server";
import RateLimit from "@/db/models/RateLimit";

export const HOUR = 60 * 60;
export const DAY = 24 * HOUR;

/** Counts this attempt and says whether it is still within `max` per window. Needs a database connection. */
export async function allow(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const window = Math.floor(Date.now() / (windowSeconds * 1000));
  const entry = await RateLimit.findOneAndUpdate(
    { _id: `${key}:${windowSeconds}:${window}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * windowSeconds * 1000) } },
    { upsert: true, new: true },
  ).lean();
  return entry!.count <= max;
}

/**
 * The caller's address as added by the reverse proxy (the last entry; earlier ones are whatever the
 * client sent). Without a proxy it can be faked, so never rely on this limit alone.
 */
export const clientIp = (req: NextRequest) =>
  req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
