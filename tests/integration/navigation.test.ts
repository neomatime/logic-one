import { describe, expect, it } from "vitest";
import { canAccessSettings } from "@/components/layout/navigation";
import type { Permission } from "@/types/domain";

function can(...permissions: Permission[]) {
  const allowed = new Set(permissions);
  return (permission: Permission) => allowed.has(permission);
}

describe("settings navigation access", () => {
  it("is hidden for employees and managers without settings permissions", () => {
    expect(canAccessSettings(can())).toBe(false);
    expect(canAccessSettings(can("performance.manage-team", "learning.assign"))).toBe(false);
  });

  it.each<Permission>(["settings.manage", "people.manage", "compliance.manage"])("is visible with %s", (permission) => {
    expect(canAccessSettings(can(permission))).toBe(true);
  });
});
