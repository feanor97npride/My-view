// Paths that open without a session. /api/cron/bills checks its own secret. /api/kb/status only exposes metadata (counts and sha), never entry text.
const PUBLIC_PATHS = ["/landing", "/login", "/privacidade", "/termos", "/api/kb/status", "/api/cron/bills"];

export const isPublicPath = (pathname: string): boolean =>
  pathname === "/" || PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
