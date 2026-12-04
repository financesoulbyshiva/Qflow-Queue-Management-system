export type OrgType =
  | "clinic"
  | "hospital"
  | "temple"
  | "public_service"
  | "business"
  | "other";

export type MemberRole = "owner" | "admin" | "staff" | "viewer";

export type CounterStatus = "open" | "paused" | "closed";

export type SessionStatus = "scheduled" | "active" | "paused" | "closed";

export type PriorityClass = "emergency" | "priority" | "standard";

export type TokenStatus =
  | "waiting"
  | "called"
  | "serving"
  | "completed"
  | "skipped"
  | "cancelled"
  | "no_show";

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  org_type: OrgType;
  timezone: string;
  is_active: boolean;
}

export interface OrganizationMembership {
  id: string;
  organization_id: string;
  role: MemberRole;
  organizations: OrganizationRecord | null;
}
