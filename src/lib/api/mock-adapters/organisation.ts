import type { OrganisationRepository, SystemRepository } from "@/lib/api/contracts";
import { database } from "./database";
import { viewer } from "./explore";
import { collection, getMockActor, recordAudit, RepositoryError, request } from "./runtime";

const organisation = collection("organisation");
const users = collection("users");
const roles = collection("roles");
const departments = collection("departments");
const integrations = collection("integrations");
const notifications = collection("notifications");
const preferences = collection("preferences");
const audit = collection("auditEvents");

export const mockOrganisationRepository: OrganisationRepository = {
  getOrganisation: () =>
    request(async () => {
      const [org] = await organisation.all();
      if (!org) throw new RepositoryError("Organisation settings are missing.", "not-found");
      return org;
    }),
  updateOrganisation: (patch) =>
    request(async () => {
      const [org] = await organisation.all();
      if (!org) throw new RepositoryError("Organisation settings are missing.", "not-found");
      if ("documentAccess" in patch) {
        const v = await viewer();
        if (!v.can("settings.manage") && !v.can("documents.manage")) throw new RepositoryError("You do not have permission to change document access.", "validation");
      }
      const updated = await organisation.patch(org.id, patch);
      await recordAudit("settings.updated", "Organisation", org.id, `Updated ${Object.keys(patch).join(", ")}`);
      return updated;
    }),

  listUsers: () => request(() => users.all()),
  createUser: (input) =>
    request(async () => {
      if ((await users.all()).some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
        throw new RepositoryError("A user with this email already exists.", "conflict");
      }
      const user = await users.insert({ ...input, status: "invited", managerId: getMockActor() }, "u");
      await recordAudit("user.created", "User", user.id, `Added demo user ${user.firstName} ${user.lastName}`);
      return user;
    }),
  updateUser: (id, patch) =>
    request(async () => {
      if (id === getMockActor() && (patch.status === "deactivated" || (patch.roleKey && patch.roleKey !== "system-admin"))) {
        throw new RepositoryError("You cannot deactivate yourself or remove your own administrator role here. Another administrator must change your role.", "validation");
      }
      const user = await users.patch(id, patch);
      await recordAudit(patch.roleKey ? "role.changed" : "user.updated", "User", id, `Updated ${user.firstName} ${user.lastName}`);
      return user;
    }),

  listRoles: () => request(() => roles.all()),
  updateRolePermissions: (id, permissions) =>
    request(async () => {
      const role = await roles.find(id);
      if (role.key === "system-admin") throw new RepositoryError("System Administrator permissions are fixed.", "validation");
      const updated = await roles.patch(id, { permissions });
      await recordAudit("role.permissions", "Role", id, `Changed permissions for ${role.name}`);
      return updated;
    }),

  listDepartments: () => request(() => departments.all()),
  createDepartment: (name) => request(() => departments.insert({ name }, "dep")),
  updateDepartment: (id, name) => request(() => departments.patch(id, { name })),
  deleteDepartment: (id) =>
    request(async () => {
      if ((await users.all()).some((u) => u.departmentId === id && u.status !== "deactivated")) {
        throw new RepositoryError("Move active people to another department before deleting it.", "validation");
      }
      await departments.remove(id);
    }),

  listIntegrations: () => request(() => integrations.all()),
};

export const mockSystemRepository: SystemRepository = {
  listNotifications: () => request(async () => (await notifications.all()).filter((n) => n.userId === getMockActor())),
  markNotificationRead: (id, read) =>
    request(async () => {
      await notifications.patch(id, { read });
    }),
  markAllNotificationsRead: () =>
    request(async () => {
      const actor = getMockActor();
      await notifications.save((await notifications.all()).map((n) => (n.userId === actor ? { ...n, read: true } : n)));
    }),
  getPreferences: () =>
    request(async () => {
      const actor = getMockActor();
      const existing = (await preferences.all()).find((p) => p.userId === actor);
      if (existing) return existing;
      return preferences.insert(
        { userId: actor, learningUpdates: true, performanceReminders: true, complianceAlerts: true, documentActivity: false, digestFrequency: "weekly" },
        "pref",
      );
    }),
  updatePreferences: (patch) =>
    request(async () => {
      const actor = getMockActor();
      const existing = (await preferences.all()).find((p) => p.userId === actor);
      if (!existing) throw new RepositoryError("Preferences not found.", "not-found");
      return preferences.patch(existing.id, patch);
    }),
  listAuditEvents: () => request(() => audit.all()),
  resetDemoData: () => request(() => database.reset()),
};
