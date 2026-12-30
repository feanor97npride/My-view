import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isPublicPath } from "@/lib/public-paths";

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const sessionInvalid = !req.auth || req.auth.error === "RefreshAccessTokenError";
  if (sessionInvalid && !isPublicPath(pathname)) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }
});

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|robots.txt|sw.js|mva/).*)"],
};
