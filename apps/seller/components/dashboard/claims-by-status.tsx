import { CLAIM_GROUP_LABEL, CLAIM_GROUP_ORDER, type ClaimGroup } from "@warraunty/core/claims";
import type { EnterpriseStats } from "@warraunty/core/types";
import { RankedBars } from "./ranked-bars";

const STAT_FOR_GROUP: Record<ClaimGroup, keyof EnterpriseStats> = {
  pending: "pendingClaims",
  needinfo: "waitingDocumentsClaims",
  inprogress: "inProgressClaims",
  approved: "approvedClaims",
  completed: "completedClaims",
  rejected: "rejectedClaims",
};

/**
 * Claims per workflow stage, kept in workflow order (not re-sorted by size).
 * The accent sits on "pending" — the stage that needs someone to act — rather
 * than on whichever bar happens to be longest.
 */
export function ClaimsByStatus({ stats }: { stats: EnterpriseStats }) {
  const rows = CLAIM_GROUP_ORDER.map((group) => ({
    key: group,
    label: CLAIM_GROUP_LABEL[group],
    count: Number(stats[STAT_FOR_GROUP[group]]) || 0,
  }));
  return (
    <RankedBars
      rows={rows}
      total={stats.totalClaims}
      accentKey="pending"
      caption="Claims by status"
      emptyText="No claims yet."
    />
  );
}
