import { NextResponse, type NextRequest } from "next/server";
import {
  GOOGLE_APP_COOKIE,
  GOOGLE_STATE_COOKIE,
  googleAuthUrl,
  isGoogleConfigured,
  newState,
  readAppRequest,
  requestOrigin,
} from "@/app/utils/googleAuth";

export const dynamic = "force-dynamic";

/** Step 1 of "Continue with Google": send the browser to Google's account chooser. */
export async function GET(req: NextRequest) {
  // The mobile app passes ?app=<its link>&challenge=<hash>
  const query = req.nextUrl.searchParams;
  const app = readAppRequest(query.get("app"), query.get("challenge"));
  if (query.has("app") && !app) return NextResponse.json({ error: "Invalid app link" }, { status: 400 });

  if (!isGoogleConfigured())
    return NextResponse.redirect(
      app ? `${app.returnUrl}?error=google_unavailable` : new URL("/login?error=google_unavailable", requestOrigin(req)),
    );

  const state = newState();
  const res = NextResponse.redirect(googleAuthUrl(req, state));
  // CSRF protection: the callback must bring back the same state value
  res.cookies.set(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 10 * 60,
  });
  if (app)
    res.cookies.set(GOOGLE_APP_COOKIE, JSON.stringify(app), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth/google",
      maxAge: 10 * 60,
    });
  // A website sign-in must not be sent to the app because of an earlier, unfinished app sign-in
  else res.cookies.delete({ name: GOOGLE_APP_COOKIE, path: "/api/auth/google" });
  return res;
}
