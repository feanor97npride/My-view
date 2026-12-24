import { cache } from "react";
import { auth } from "@/auth";
import { primaryTz } from "./calendar";
import { DEFAULT_TZ } from "./task-dates";

// Time zone of the signed-in user's main calendar. "Today" and "this month" must use it,
// never the server clock (UTC in production, already tomorrow after 21h in Brasília).
export const getUserTz = cache(async (): Promise<string> => {
  const session = await auth();
  return session?.accessToken ? primaryTz(session.accessToken).catch(() => DEFAULT_TZ) : DEFAULT_TZ;
});
