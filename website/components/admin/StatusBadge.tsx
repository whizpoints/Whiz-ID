import { cn } from "@/lib/utils";

const MAP: Record<string, string> = {
  COMPLETED: "badge-success",
  ACTIVE: "badge-success",
  PENDING: "badge-warn",
  FAILED: "badge-danger",
  CANCELLED: "badge-neutral",
  REFUNDED: "badge-danger",
  REVOKED: "badge-danger",
  EXPIRED: "badge-neutral",
  EXHAUSTED: "badge-warn",
  LICENSE_REVOKED: "badge-danger",
  ORDER_NOT_PAID: "badge-danger",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const label = status.toLowerCase().replace(/_/g, " ");
  return (
    <span className={cn(MAP[status.toUpperCase()] || "badge-neutral", className)}>
      {label}
    </span>
  );
}
