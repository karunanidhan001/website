import {
  CircleCheck,
  CircleDashed,
  CircleX,
  Clock,
  FileQuestion,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  ShieldQuestion,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import { CLAIM_GROUP_LABEL, claimGroup, type ClaimGroup } from "../claims";
import type { WarrantyStatus } from "../types";

type Tone = "neutral" | "success" | "warning" | "danger";

/**
 * Only the icon carries the status colour; the word stays in a text role. A
 * tinted pill per row turns a list into confetti, and status is never colour
 * alone anyway — the label says it.
 */
const TONE_CLASS: Record<Tone, string> = {
  neutral: "text-text-muted",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

function Pill({ tone, icon: Icon, label }: { tone: Tone; icon: LucideIcon; label: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs whitespace-nowrap text-text-secondary">
      <Icon className={cn("size-3.5 shrink-0", TONE_CLASS[tone])} aria-hidden />
      {label}
    </span>
  );
}

const CLAIM_GROUP_STYLE: Record<ClaimGroup, { tone: Tone; icon: LucideIcon }> = {
  pending: { tone: "warning", icon: Clock },
  needinfo: { tone: "neutral", icon: FileQuestion },
  inprogress: { tone: "neutral", icon: Wrench },
  approved: { tone: "success", icon: CircleCheck },
  completed: { tone: "neutral", icon: CircleCheck },
  rejected: { tone: "danger", icon: CircleX },
};

export function ClaimStatusBadge({ status }: { status: string | undefined }) {
  const group = claimGroup(status);
  if (!group) {
    return <Pill tone="neutral" icon={CircleDashed} label={status ? humanize(status) : "Unknown"} />;
  }
  const { tone, icon } = CLAIM_GROUP_STYLE[group];
  return <Pill tone={tone} icon={icon} label={CLAIM_GROUP_LABEL[group]} />;
}

export const WARRANTY_STATUS_LABEL: Record<WarrantyStatus, string> = {
  ACTIVE: "Active",
  EXPIRING_SOON: "Expiring soon",
  EXPIRED: "Expired",
  UNKNOWN: "No expiry date",
};

const WARRANTY_STYLE: Record<WarrantyStatus, { tone: Tone; icon: LucideIcon }> = {
  ACTIVE: { tone: "success", icon: ShieldCheck },
  EXPIRING_SOON: { tone: "warning", icon: ShieldAlert },
  EXPIRED: { tone: "danger", icon: ShieldOff },
  UNKNOWN: { tone: "neutral", icon: ShieldQuestion },
};

export function toWarrantyStatus(value: string | undefined): WarrantyStatus {
  const upper = (value ?? "").toUpperCase();
  return upper in WARRANTY_STYLE ? (upper as WarrantyStatus) : "UNKNOWN";
}

export function WarrantyStatusBadge({ status }: { status: string | undefined }) {
  const normalized = toWarrantyStatus(status);
  const { tone, icon } = WARRANTY_STYLE[normalized];
  return <Pill tone={tone} icon={icon} label={WARRANTY_STATUS_LABEL[normalized]} />;
}

function humanize(value: string) {
  const lower = value.replace(/_/g, " ").toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
