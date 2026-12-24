import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { isAllowedEmail } from "@/lib/allowed-email";
import { refreshGoogleToken } from "@/lib/google-token";

// AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET and AUTH_SECRET are read from the environment by Auth.js.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      authorization: {
        params: {
          scope:
            "openid email profile https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.settings.basic https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file",
          access_type: "offline",
          prompt: "consent", // forces a refresh token on every sign-in
        },
      },
    }),
  ],
  pages: { signIn: "/login" },
  callbacks: {
    signIn: ({ profile }) =>
      isAllowedEmail(profile, process.env.ALLOWED_EMAILS?.trim() || process.env.ALLOWED_EMAIL?.trim()),
    async jwt({ token, account }) {
      if (account) {
        return {
          ...token,
          accessToken: account.access_token,
          refreshToken: account.refresh_token,
          expiresAt: (account.expires_at ?? 0) * 1000,
        };
      }
      if (token.expiresAt && Date.now() < token.expiresAt - 60_000) return token;
      return refreshGoogleToken(token);
    },
    session({ session, token }) {
      // Server only: /api/auth/session removes it before answering the browser (see session-response.ts).
      session.accessToken = token.accessToken;
      session.error = token.error;
      return session;
    },
  },
});
