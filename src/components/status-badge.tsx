import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  CircleDashed,
  Clock,
  PlayCircle,
  Wallet,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ContributionStatus, MemberStatus, PlanStatus, SettlementStatus } from "@/lib/types";
import { PLAN_STATUS_LABEL } from "@/lib/types";

// Status selalu ikon + teks (PRD §11: jangan hanya warna).
const PLAN_META: Record<PlanStatus, { tone: "neutral" | "success" | "warning" | "info" | "danger"; Icon: typeof Clock }> = {
  planning: { tone: "neutral", Icon: CircleDashed },
  collecting: { tone: "warning", Icon: Wallet },
  in_progress: { tone: "info", Icon: PlayCircle },
  completed: { tone: "success", Icon: CheckCircle2 },
  cancelled: { tone: "danger", Icon: Ban },
};

export function PlanStatusBadge({ status }: { status: PlanStatus }) {
  const { tone, Icon } = PLAN_META[status];
  return (
    <Badge tone={tone}>
      <Icon />
      {PLAN_STATUS_LABEL[status]}
    </Badge>
  );
}

const CONTRIB_META: Record<ContributionStatus, { tone: "neutral" | "success" | "warning" | "danger"; label: string; Icon: typeof Clock }> = {
  pending: { tone: "warning", label: "Menunggu verifikasi", Icon: Clock },
  paid: { tone: "success", label: "Terkonfirmasi", Icon: CheckCircle2 },
  rejected: { tone: "danger", label: "Ditolak", Icon: XCircle },
};

export function ContributionStatusBadge({ status }: { status: ContributionStatus }) {
  const { tone, label, Icon } = CONTRIB_META[status];
  return (
    <Badge tone={tone}>
      <Icon />
      {label}
    </Badge>
  );
}

const SETTLE_META: Record<SettlementStatus, { tone: "neutral" | "success" | "warning" | "danger"; label: string; Icon: typeof Clock }> = {
  pending: { tone: "warning", label: "Menunggu konfirmasi", Icon: Clock },
  paid: { tone: "success", label: "Lunas", Icon: CheckCircle2 },
  rejected: { tone: "danger", label: "Ditolak", Icon: AlertTriangle },
};

export function SettlementStatusBadge({ status }: { status: SettlementStatus }) {
  const { tone, label, Icon } = SETTLE_META[status];
  return (
    <Badge tone={tone}>
      <Icon />
      {label}
    </Badge>
  );
}

const MEMBER_META: Record<MemberStatus, { tone: "neutral" | "success" | "warning" | "danger"; label: string; Icon: typeof Clock }> = {
  active: { tone: "success", label: "Aktif", Icon: CheckCircle2 },
  left: { tone: "neutral", label: "Keluar", Icon: CircleDashed },
  removed: { tone: "danger", label: "Dikeluarkan", Icon: Ban },
};

export function MemberStatusBadge({ status }: { status: MemberStatus }) {
  const { tone, label, Icon } = MEMBER_META[status];
  return (
    <Badge tone={tone}>
      <Icon />
      {label}
    </Badge>
  );
}