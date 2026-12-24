// The Google access token lives in the session for server code only. Auth.js also answers the browser
// at /api/auth/session, so that response is rebuilt with an allowlist: a new field stays private by default.
export async function withoutServerFields(req: Request, res: Response): Promise<Response> {
  if (!new URL(req.url).pathname.endsWith("/session")) return res;
  const text = await res.text();
  const headers = new Headers(res.headers); // keeps the renewed session cookies
  headers.delete("content-length");
  let body = text;
  try {
    const full = JSON.parse(text) as Record<string, unknown> | null;
    if (full && typeof full === "object") {
      const { user, expires, error, message } = full;
      body = JSON.stringify({ user, expires, error, message });
    }
  } catch {
    // Not a session: nothing to hide, but never forward something unexpected.
    body = "null";
  }
  return new Response(body, { status: res.status, headers });
}
