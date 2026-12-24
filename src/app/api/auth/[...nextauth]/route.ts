import type { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { withoutServerFields } from "@/lib/session-response";

export const GET = async (req: NextRequest) => withoutServerFields(req, await handlers.GET(req));
export const POST = async (req: NextRequest) => withoutServerFields(req, await handlers.POST(req));
