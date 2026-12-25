"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, CheckCircle2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { MaintenanceRequest } from "@/entities/maintenance/model/maintenance.types";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { useToast } from "@/shared/providers/ToastProvider";
import { formatMaintenanceProblemDescription } from "./ai-support.constants";
import type { MaintenanceDraft } from "./ai-support.types";

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

interface MaintenanceDraftPanelProps {
  initialDraft: MaintenanceDraft;
  onBack: () => void;
  onSubmitted: (request: MaintenanceRequest) => void;
}

export function MaintenanceDraftPanel({
  initialDraft,
  onBack,
  onSubmitted,
}: MaintenanceDraftPanelProps) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [draft, setDraft] = useState<MaintenanceDraft>(initialDraft);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdRequest, setCreatedRequest] =
    useState<MaintenanceRequest | null>(null);

  const canSubmit =
    Boolean(draft.assetId) &&
    draft.assetEligible &&
    Boolean(draft.reportedProblem.trim()) &&
    !submitting &&
    !createdRequest;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.assetId || !draft.assetEligible) {
      setErrorMsg(
        "Select an eligible assigned asset (REGISTERED, AVAILABLE, or ASSIGNED) before submitting.",
      );
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await maintenanceServiceClient.createRequest({
        assetId: draft.assetId,
        problemDescription: formatMaintenanceProblemDescription(draft),
        priority: draft.priority,
        majorMaintenance: draft.majorMaintenance,
      });
      setCreatedRequest(res.data);
      notify({
        tone: "success",
        title: `Maintenance request ${res.data.requestReference} submitted`,
        description:
          "Routed to System Administration for technician assignment.",
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "maintenance", "requests"],
        }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "assets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", "asset"] }),
      ]);
      onSubmitted(res.data);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setErrorMsg(msg);
      notify({
        tone: "destructive",
        title: "Maintenance submission failed",
        description: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to Chat</span>
        </button>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground">
          <FileText className="size-3.5 text-primary" aria-hidden="true" />
          <span>Maintenance Request</span>
        </span>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 text-xs"
      >
        <div className="rounded-lg border bg-muted/30 p-2.5">
          <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
            Selected Hardware Asset
          </p>
          <p className="mt-0.5 font-semibold text-foreground">
            {draft.assetName}
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {draft.assetTag} · {draft.deviceType}
          </p>
        </div>

        {!draft.assetId ? (
          <div className="flex items-start gap-2 rounded-lg border border-[#F58220]/40 bg-[#F58220]/10 p-2.5 text-[11px] text-foreground">
            <AlertCircle
              className="mt-0.5 size-3.5 shrink-0 text-[#F58220]"
              aria-hidden="true"
            />
            <p>
              No assigned hardware asset is selected. Return to chat and select an eligible device before submitting a maintenance request.
            </p>
          </div>
        ) : !draft.assetEligible ? (
          <div className="flex items-start gap-2 rounded-lg border border-[#F58220]/40 bg-[#F58220]/10 p-2.5 text-[11px] text-foreground">
            <AlertCircle
              className="mt-0.5 size-3.5 shrink-0 text-[#F58220]"
              aria-hidden="true"
            />
            <p>
              This asset is not currently eligible for a new maintenance request (e.g., already under maintenance or pending disposal).
            </p>
          </div>
        ) : null}

        {errorMsg ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-[11px] text-destructive">
            {errorMsg}
          </div>
        ) : null}

        {createdRequest ? (
          <div className="space-y-2 rounded-lg border border-success/40 bg-success/10 p-3 text-[11px] text-foreground">
            <p className="flex items-center gap-1.5 font-semibold text-success">
              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              <span>Submitted: {createdRequest.requestReference}</span>
            </p>
            <p className="text-muted-foreground">
              Status: {createdRequest.status}. A System Administrator will assign an available Workshop Technician.
            </p>
            <Link
              href="/custodian/requests"
              className="inline-block font-medium text-primary hover:underline"
            >
              View in My Requests →
            </Link>
          </div>
        ) : null}

        <div className="space-y-1">
          <label
            htmlFor="ai-draft-problem"
            className="font-medium text-foreground"
          >
            Reported Problem
          </label>
          <Textarea
            id="ai-draft-problem"
            rows={2}
            value={draft.reportedProblem}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, reportedProblem: e.target.value }))
            }
            disabled={Boolean(createdRequest)}
            required
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="ai-draft-priority"
            className="font-medium text-foreground"
          >
            Priority
          </label>
          <Select
            value={draft.priority}
            onValueChange={(value) => {
              if (value) {
                setDraft((prev) => ({
                  ...prev,
                  priority: value as MaintenanceDraft["priority"],
                }));
              }
            }}
            disabled={Boolean(createdRequest)}
          >
            <SelectTrigger id="ai-draft-priority" className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIORITIES.map((p) => (
                <SelectItem key={p} value={p} className="text-xs">
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="ai-draft-steps"
            className="font-medium text-foreground"
          >
            Troubleshooting Steps Attempted
          </label>
          <Textarea
            id="ai-draft-steps"
            rows={4}
            value={draft.troubleshootingAttempted}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                troubleshootingAttempted: e.target.value,
              }))
            }
            disabled={Boolean(createdRequest)}
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="ai-draft-outcomes"
            className="font-medium text-foreground"
          >
            Troubleshooting Outcome
          </label>
          <Textarea
            id="ai-draft-outcomes"
            rows={2}
            value={draft.outcomes}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, outcomes: e.target.value }))
            }
            disabled={Boolean(createdRequest)}
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="ai-draft-notes"
            className="font-medium text-foreground"
          >
            Additional Notes (optional)
          </label>
          <Input
            id="ai-draft-notes"
            value={draft.additionalNotes}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, additionalNotes: e.target.value }))
            }
            placeholder="Any error code, urgency, or availability details"
            className="h-8 text-xs"
            disabled={Boolean(createdRequest)}
          />
        </div>

        <label className="flex items-center gap-2 text-[11px] font-medium text-foreground">
          <input
            type="checkbox"
            checked={draft.majorMaintenance}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                majorMaintenance: e.target.checked,
              }))
            }
            disabled={Boolean(createdRequest)}
          />
          <span>Major repair suspected (requires Manager approval)</span>
        </label>

        <div className="mt-auto flex flex-wrap justify-end gap-2 border-t pt-2.5">
          <Button type="button" size="sm" variant="outline" onClick={onBack}>
            {createdRequest ? "Back to Chat" : "Cancel"}
          </Button>
          {!createdRequest ? (
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {submitting ? "Submitting..." : "Submit Maintenance Request"}
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
