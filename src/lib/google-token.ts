// Google access-token renewal, kept apart from Auth.js so it can be tested with a fake fetch.
export type GoogleToken = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  error?: string;
};

export async function refreshGoogleToken<T extends GoogleToken>(
  token: T,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<T> {
  if (!token.refreshToken) return { ...token, error: "RefreshAccessTokenError" };
  try {
    const res = await fetchFn("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({
        client_id: process.env.AUTH_GOOGLE_ID ?? "",
        client_secret: process.env.AUTH_GOOGLE_SECRET ?? "",
        grant_type: "refresh_token",
        refresh_token: token.refreshToken,
      }),
    });
    // Google is unstable or rate-limiting: keep the session and try again on the next request.
    if (res.status === 429 || res.status >= 500) return token;
    if (!res.ok) return { ...token, error: "RefreshAccessTokenError" };
    const j = (await res.json()) as { access_token?: string; expires_in?: number; refresh_token?: string };
    if (!j.access_token) return token;
    return {
      ...token,
      accessToken: j.access_token,
      refreshToken: j.refresh_token ?? token.refreshToken,
      expiresAt: now() + (j.expires_in ?? 3600) * 1000,
      error: undefined, // a past failure must not outlive a successful renewal
    };
  } catch {
    return token; // network failure or timeout: same as an unstable Google
  }
}
