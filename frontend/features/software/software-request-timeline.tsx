"use client";

import { CheckCircle2, Circle, Clock, XCircle } from "lucide-react";
import type { SoftwareRequest } from "@/entities/software/model/software-request.types";
import { StatusBadge } from "@/shared/components/data-display/status-badge";

export function softwareRequestStatusTone(
  status: SoftwareRequest["status"],
): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "COMPLETED") return "success";
  if (status === "REJECTED" || status === "CANCELLED") return "danger";
  if (
    status === "PENDING_LICENSE_AVAILABILITY" ||
    status === "ACTIVATION_PENDING" ||
    status === "PENDING_COMPLIANCE_CHECK" ||
    status === "AWAITING_EMPLOYEE_CONFIRMATION"
  ) {
    return "warning";
  }
  if (
    status === "APPROVED_FOR_INSTALLATION" ||
    status === "INSTALLATION_IN_PROGRESS" ||
    status === "INSTALLED_PENDING_LICENSE" ||
    status === "LICENSE_ALLOCATED"
  ) {
    return "info";
  }
  return "neutral";
}

export function SoftwareRequestStatusBadge({
  status,
}: {
  status: SoftwareRequest["status"];
}) {
  return (
    <StatusBadge
      label={status.replaceAll("_", " ")}
      tone={softwareRequestStatusTone(status)}
    />
  );
}

interface TimelineStep {
  label: string;
  state: "done" | "active" | "pending" | "failed" | "skipped";
}

export function SoftwareRequestTimeline({ req }: { req: SoftwareRequest }) {
  const closedBad = req.status === "REJECTED" || req.status === "CANCELLED";
  const installed = req.installationTaskStatus === "INSTALLED";
  const compliant = req.complianceStatus === "COMPLIANT";
  const completed = req.status === "COMPLETED";

  const steps: TimelineStep[] = [
    { label: "Submitted", state: "done" },
    {
      label: "Reviewed",
      state: closedBad
        ? "failed"
        : req.reviewedAt
          ? req.status === "PENDING_LICENSE_AVAILABILITY"
            ? "active"
            : "done"
          : "active",
    },
    {
      label: "Installed",
      state: installed
        ? "done"
        : req.installationTaskStatus === "INSTALLATION_FAILED"
          ? "failed"
          : req.status === "APPROVED_FOR_INSTALLATION" || req.status === "INSTALLATION_IN_PROGRESS"
            ? "active"
            : "pending",
    },
    {
      label: "Licensed",
      state: !req.licenseRequired
        ? "skipped"
        : req.licenseAllocationId
          ? "done"
          : req.status === "INSTALLED_PENDING_LICENSE"
            ? "active"
            : "pending",
    },
    {
      label: "Activated",
      state: !req.activationRequired
        ? "skipped"
        : req.activationStatus === "ACTIVATED"
          ? "done"
          : req.activationStatus === "ACTIVATION_FAILED"
            ? "failed"
            : req.status === "ACTIVATION_PENDING"
              ? "active"
              : "pending",
    },
    {
      label: "Compliant",
      state: compliant
        ? "done"
        : req.complianceStatus === "NON_COMPLIANT"
          ? "failed"
          : req.status === "PENDING_COMPLIANCE_CHECK"
            ? "active"
            : "pending",
    },
    {
      label: "Confirmed",
      state: completed
        ? "done"
        : req.status === "AWAITING_EMPLOYEE_CONFIRMATION"
          ? "active"
          : "pending",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
      {steps.map((step) => {
        const icon =
          step.state === "done" || step.state === "skipped" ? (
            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
          ) : step.state === "failed" ? (
            <XCircle className="size-4 text-destructive" aria-hidden="true" />
          ) : step.state === "active" ? (
            <Clock className="size-4 text-[#04264A]" aria-hidden="true" />
          ) : (
            <Circle className="size-4 text-muted-foreground/50" aria-hidden="true" />
          );
        return (
          <div
            key={step.label}
            className="flex items-center gap-1.5 rounded-lg border bg-background px-2.5 py-2 text-xs"
          >
            {icon}
            <span className={step.state === "pending" ? "text-muted-foreground" : "font-medium"}>
              {step.label}
              {step.state === "skipped" ? " (N/A)" : ""}
            </span>
          </div>
        );
      })}
    </div>
  );
}

