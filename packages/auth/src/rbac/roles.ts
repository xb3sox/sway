import {
  adminAc,
  memberAc,
  ownerAc,
} from "better-auth/plugins/organization/access";

import { ac } from "./permissions";

import type { MemberRole } from "../types";

const member = ac.newRole({
  billing: ["read"],
  ...memberAc.statements,
});

const admin = ac.newRole({
  billing: ["create", "read"],
  ...adminAc.statements,
});

const owner = ac.newRole({
  billing: ["create", "read", "update", "delete"],
  ...ownerAc.statements,
});

export const roles = {
  member,
  admin,
  owner,
} as const;

const memberRoles = [
  "member",
  "admin",
  "owner",
] as const satisfies readonly MemberRole[];

/**
 * A member's role, or `member` for anything else. Lives here, zod-free, so
 * pages that only check permissions (the pricing plans) skip zod.
 */
export const toMemberRole = (role: unknown): MemberRole =>
  memberRoles.find((memberRole) => memberRole === role) ?? "member";
