// Paths that open without a session. /api/kb/status only exposes metadata (counts and sha), never entry text.
const PUBLIC_PATHS = ["/landing", "/login", "/privacidade", "/termos", "/api/kb/status"];

export const isPublicPath = (pathname: string): boolean =>
  pathname === "/" || PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
