// Server-side permission checks. The client RouteAccessGuard only explains the block to the user;
// these functions are what actually enforces it.
import { NextResponse } from "next/server";
import { getCurrentUserAccess } from "./access";
import { canAccessPath, type ModulePath } from "./access-model";
import { accessDenial, type Capability } from "./access-policy";

// Returns the error response to send, or null when the request may proceed.
export async function denyApi(capability?: Capability): Promise<NextResponse | null> {
  const denial = accessDenial(await getCurrentUserAccess(), capability);
  return denial ? NextResponse.json({ error: denial.error }, { status: denial.status }) : null;
}

// Pages return null when this is false: the layout already shows the "acesso restrito" message,
// and no data is loaded or sent to the browser.
export async function canOpenPage(path: ModulePath): Promise<boolean> {
  const access = await getCurrentUserAccess();
  return access.active && canAccessPath(path, access.allowedModules, access.isAdmin);
}
