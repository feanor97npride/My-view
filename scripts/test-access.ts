import assert from "node:assert/strict";
import {
  ALL_MODULE_PATHS,
  MASTER_ADMIN_EMAIL,
  canAccessPath,
  defaultAccessConfig,
  resolveUserAccess,
} from "../src/lib/access-model.ts";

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

console.log("access: ok");
