import assert from "node:assert/strict";
import {
  ALL_MODULE_PATHS,
  MASTER_ADMIN_EMAIL,
  masterAdminEmail,
  canAccessPath,
  defaultAccessConfig,
  resolveUserAccess,
} from "../src/lib/access-model.ts";
import { accessDenial, can, canUseTool } from "../src/lib/access-policy.ts";

const cfg = defaultAccessConfig();

// 1. Master Admin always has full access and admin role
const master = resolveUserAccess("MARCOS97.LOTR@GMAIL.COM ", cfg);
assert.equal(master.email, MASTER_ADMIN_EMAIL);
assert.equal(master.isMaster, true);
assert.equal(master.isAdmin, true);
assert.equal(master.active, true);
assert.deepEqual(master.allowedModules, ALL_MODULE_PATHS);
assert.equal(canAccessPath("/admin", master.allowedModules, master.isAdmin), true);
assert.equal(canAccessPath("/conhecimento/kes", master.allowedModules, master.isAdmin), true);

// 2. Restricted user only sees allowed modules
cfg.users["convidado@empresa.com"] = {
  email: "convidado@empresa.com",
  role: "user",
  active: true,
  modules: ["/", "/semana"],
  updatedAt: "2026-11-29T00:00:00.000Z",
};
const guest = resolveUserAccess("convidado@empresa.com", cfg);
assert.equal(guest.isAdmin, false);
assert.equal(guest.active, true);
assert.deepEqual(guest.allowedModules, ["/", "/semana"]);
assert.equal(canAccessPath("/", guest.allowedModules, guest.isAdmin), true);
assert.equal(canAccessPath("/semana", guest.allowedModules, guest.isAdmin), true);
assert.equal(canAccessPath("/emails", guest.allowedModules, guest.isAdmin), false);
assert.equal(canAccessPath("/conhecimento/kes", guest.allowedModules, guest.isAdmin), false);
assert.equal(canAccessPath("/admin", guest.allowedModules, guest.isAdmin), false);

// 3. Deactivated user has zero access
cfg.users["bloqueado@empresa.com"] = {
  email: "bloqueado@empresa.com",
  role: "user",
  active: false,
  modules: ["/", "/emails"],
  updatedAt: "2026-11-29T00:00:00.000Z",
};
const blocked = resolveUserAccess("bloqueado@empresa.com", cfg);
assert.equal(blocked.active, false);
assert.deepEqual(blocked.allowedModules, []);

// 4. Server decision used by every API route
assert.equal(accessDenial(master, "finance"), null);
assert.equal(accessDenial(guest, "tasks"), null);
assert.equal(accessDenial(guest), null);
assert.equal(accessDenial(guest, "emails")?.status, 403);
assert.equal(accessDenial(guest, "drive")?.status, 403);
assert.equal(accessDenial(blocked)?.status, 403); // suspended: refused even where no module is required
assert.equal(accessDenial(blocked, "home")?.status, 403);
assert.equal(accessDenial(resolveUserAccess(null, cfg))?.status, 401);

// 5. Rules unreadable (database down): fail closed for everyone but the Master Admin
const offline = resolveUserAccess("convidado@empresa.com", null);
assert.equal(offline.active, false);
assert.deepEqual(offline.allowedModules, []);
assert.equal(accessDenial(offline, "home")?.status, 503);
assert.equal(accessDenial(resolveUserAccess(MASTER_ADMIN_EMAIL, null), "finance"), null);

// 6. Shared capabilities open with any of their modules
const only = (modules: string[]) => ({ ...guest, allowedModules: modules as typeof guest.allowedModules });
assert.equal(can(only(["/drive"]), "createTask"), true);
assert.equal(can(only(["/drive"]), "tasks"), false);
assert.equal(can(only(["/emails"]), "agenda"), true);

// 7. Assistant tools follow the same modules; unknown tools are refused
assert.equal(canUseTool(guest, "create_calendar_event"), true);
assert.equal(canUseTool(guest, "read_google_drive_file"), false);
assert.equal(canUseTool(guest, "create_gmail_draft"), false);
assert.equal(canUseTool(guest, "save_memory"), true);
assert.equal(canUseTool(blocked, "save_memory"), false);
assert.equal(canUseTool(master, "ferramenta_nova"), false);

// The master admin can be changed by the environment; an invalid value never locks everyone out
assert.equal(masterAdminEmail(" Dono@Empresa.com "), "dono@empresa.com");
assert.equal(masterAdminEmail(""), masterAdminEmail());
assert.equal(masterAdminEmail("sem-arroba"), masterAdminEmail());

console.log("access: ok");
