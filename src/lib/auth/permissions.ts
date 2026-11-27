export type RoleKey = "SUPER_ADMIN" | "ADMIN" | "CONTENT_MANAGER" | "SUPPORT_MODERATOR" | "CUSTOMER";

export const PERMISSIONS = {
  "analytics.view": "View analytics dashboards",
  "catalog.manage": "Create, edit and archive products, categories and brands",
  "orders.view": "View demo orders and customer details",
  "orders.manage": "Change demo order status, cancel and refund (simulated)",
  "users.view": "View user accounts and activity",
  "users.manage": "Suspend, restore and edit users, XP and achievements",
  "roles.manage": "Change user roles",
  "content.manage": "Edit homepage, appearance, banners and Living World settings",
  "promotions.manage": "Create and edit promo codes",
  "integrations.manage": "Run synchronization and configure API providers",
  "logs.view": "Read the admin audit log",
  "settings.manage": "Change global settings such as exchange rates",
} as const;

export type Permission = keyof typeof PERMISSIONS;
const ALL = Object.keys(PERMISSIONS) as Permission[];

export const ROLE_PERMISSIONS: Record<RoleKey, Permission[]> = {
  SUPER_ADMIN: ALL,
  ADMIN: ALL,
  CONTENT_MANAGER: ["analytics.view", "catalog.manage", "content.manage", "promotions.manage"],
  SUPPORT_MODERATOR: ["analytics.view", "orders.view", "orders.manage", "users.view"],
  CUSTOMER: [],
};

export const ROLE_LABELS: Record<RoleKey, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Administrator",
  CONTENT_MANAGER: "Content Manager",
  SUPPORT_MODERATOR: "Support Moderator",
  CUSTOMER: "Customer",
};

export const STAFF_ROLES: RoleKey[] = ["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER", "SUPPORT_MODERATOR"];

export function can(role: RoleKey, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Only a Super Admin may grant or revoke the Super Admin role. */
export function canAssignRole(actor: RoleKey, from: RoleKey, to: RoleKey): boolean {
  if (!can(actor, "roles.manage")) return false;
  if ((from === "SUPER_ADMIN" || to === "SUPER_ADMIN") && actor !== "SUPER_ADMIN") return false;
  return true;
}
