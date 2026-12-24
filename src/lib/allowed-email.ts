// Verified Google accounts allowed to sign in.
// Supports a single address, a comma/space-separated list, or "*" for any verified Google account.
export function isAllowedEmail(
  profile: { email?: string | null; email_verified?: boolean | null } | null | undefined,
  allowed: string | undefined,
): boolean {
  if (!profile?.email || profile.email_verified !== true || !allowed) return false;
  const list = allowed
    .split(/[\s,;]+/)
    .map((s) => s.replace(/^["']+|["']+$/g, "").trim().toLowerCase())
    .filter(Boolean);
  if (list.length === 0) return false;
  if (list.includes("*")) return true;
  return list.includes(profile.email.trim().toLowerCase());
}

const configuredEmails = () => process.env.ALLOWED_EMAILS?.trim() || process.env.ALLOWED_EMAIL?.trim() || "";

// First address of the allowlist: the original owner, who inherits data saved before accounts were separated.
export function primaryAllowedEmail(raw: string = configuredEmails()): string | null {
  const first = raw
    .split(/[\s,;]+/)
    .map((s) => s.replace(/^["']+|["']+$/g, "").trim().toLowerCase())
    .find((s) => s && s !== "*");
  return first ?? null;
}

// `user_email` values an account may read. Rows without an owner ('') belong to the primary account only.
export function readableOwners(email: string, primary: string | null = primaryAllowedEmail()): string[] {
  return email && email === primary ? [email, ""] : [email];
}
