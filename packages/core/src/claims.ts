// Claim status grouping, mirrored from CLAIM_STATUS_GROUPS in
// GuaranteeHai2/backend/lambda/index.js. The backend accepts several legacy
// spellings per group; the UI only ever shows the group.

export type ClaimGroup = "pending" | "needinfo" | "inprogress" | "approved" | "completed" | "rejected";

const CLAIM_STATUS_GROUPS: Record<ClaimGroup, string[]> = {
  pending: ["PENDING", "OPEN", "IN_REVIEW", "SUBMITTED", "UNDER_REVIEW"],
  needinfo: ["WAITING_DOCUMENTS", "NEED_MORE_INFO", "NEED_MORE_INFORMATION"],
  inprogress: ["ENGINEER_ASSIGNED", "IN_PROGRESS", "ASSIGNED"],
  approved: ["APPROVED", "RESOLVED", "ACCEPTED"],
  completed: ["COMPLETED", "CLOSED"],
  rejected: ["REJECTED", "DENIED"],
};

/** Workflow order — use this (not count order) wherever groups are listed. */
export const CLAIM_GROUP_ORDER: ClaimGroup[] = [
  "pending",
  "needinfo",
  "inprogress",
  "approved",
  "completed",
  "rejected",
];

export const CLAIM_GROUP_LABEL: Record<ClaimGroup, string> = {
  pending: "Awaiting review",
  needinfo: "Documents requested",
  inprogress: "Engineer assigned",
  approved: "Approved",
  completed: "Completed",
  rejected: "Rejected",
};

export function claimGroup(status: string | undefined): ClaimGroup | null {
  const normalized = (status ?? "").toUpperCase();
  for (const group of CLAIM_GROUP_ORDER) {
    if (CLAIM_STATUS_GROUPS[group].includes(normalized)) return group;
  }
  return null;
}

/** Groups that still need someone at the company to act. */
export const OPEN_CLAIM_GROUPS: ClaimGroup[] = ["pending", "needinfo", "inprogress"];
