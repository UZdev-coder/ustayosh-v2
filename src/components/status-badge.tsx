"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

export type StatusKind = "listing" | "application" | "order";

const TONES: Record<string, string> = {
  "listing:OPEN": "badge-success",
  "listing:ASSIGNED": "badge-info",
  "listing:COMPLETED": "badge-neutral",
  "listing:CANCELLED": "badge-neutral",
  "listing:DRAFT": "badge-neutral",
  "application:PENDING": "badge-warn",
  "application:ACCEPTED": "badge-success",
  "application:REJECTED": "badge-danger",
  "application:WITHDRAWN": "badge-neutral",
  "order:CREATED": "badge-neutral",
  "order:FUNDED": "badge-info",
  "order:IN_PROGRESS": "badge-info",
  "order:SUBMITTED": "badge-warn",
  "order:COMPLETED": "badge-success",
  "order:DISPUTED": "badge-danger",
  "order:CANCELLED": "badge-neutral",
  "order:REFUNDED": "badge-neutral",
};

export function StatusBadge({
  kind,
  status,
  className,
}: {
  kind: StatusKind;
  status: string;
  className?: string;
}) {
  const t = useTranslations("statuses");
  const tone = TONES[`${kind}:${status}`] ?? "badge-neutral";

  return (
    <span className={cn("badge shrink-0", tone, className)}>{t(`${kind}.${status}`)}</span>
  );
}
