import { StatusBadge, type StatusTone } from "@/shared/components/data-display/status-badge";

export function getAssetStatusTone(status: string): StatusTone {
  switch (status) {
    case "AVAILABLE":
    case "COMPLETED":
    case "CLOSED":
    case "ACTIVE":
    case "APPROVED":
    case "RECEIVED":
    case "VERIFIED":
    case "FIXED_ASSET":
    case "SUCCESS":
    case "COMPLIANT":
    case "PASSED":
    case "ISSUED":
    case "INSTALLED":
      return "success";
    case "ASSIGNED":
    case "PROCESSED":
    case "IN_PROGRESS":
    case "DIAGNOSED":
    case "INSPECTED":
    case "REGISTERED":
      return "info";
    case "UNDER_MAINTENANCE":
    case "READY_FOR_COLLECTION":
    case "PENDING":
    case "PENDING_CONFIRMATION":
    case "PENDING_APPROVAL":
    case "PENDING_DISPOSAL":
    case "AWAITING_RECEIPT":
    case "REQUESTED":
    case "DRAFT":
    case "OPEN":
      return "warning";
    case "DISPOSED":
    case "REJECTED":
    case "APPROVAL_REJECTED":
    case "CANCELLED":
    case "DAMAGED":
    case "UNAVAILABLE":
    case "FAILED":
    case "FAILURE":
    case "DENIED":
    case "ERROR":
    case "NON_COMPLIANT":
      return "danger";
    default:
      return "neutral";
  }
}

export function WorkflowStatusBadge({ status }: { status: string }) {
  const label = status === "PROCESSED" ? "AWAITING RECEIPT" : status.replaceAll("_", " ");
  return <StatusBadge label={label} tone={getAssetStatusTone(status)} />;
}

const ASSET_STATUS_LABELS: Record<string, string> = {
  REGISTERED: "Registered — Ready for Initial Assignment",
  AVAILABLE: "Available in Pool",
  ASSIGNED: "Assigned to Department Custodian",
  UNDER_MAINTENANCE: "In Internal Workshop Maintenance",
  UNAVAILABLE: "Temporarily Unavailable",
  PENDING_DISPOSAL: "Pending Disposal Authorization",
  DISPOSED: "Disposed (Finalized)",
};

export function describeAssetStatus(status: string): string {
  return ASSET_STATUS_LABELS[status] ?? status;
}