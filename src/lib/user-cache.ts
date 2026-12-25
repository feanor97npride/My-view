import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";

/**
 * Cached per account. `load` uses the access token from its closure, never as an argument: arguments become
 * part of the cache key, so the hourly Google token renewal would throw the cache away.
 */
export function cachedForUser<T>(email: string, parts: string[], opts: { revalidate: number; tags: string[] }, load: () => Promise<T>): Promise<T> {
  if (!email) return load(); // without an account there is nothing to tell one person's data from another's
  return unstable_cache(load, [...parts, email], opts)();
}

// Tells long-lived tokens (ClickUp, GitHub) apart in a cache key without writing them there.
export const tokenMark = (token: string) => createHash("sha256").update(token).digest("hex").slice(0, 16);
