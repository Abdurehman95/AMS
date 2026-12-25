import type {
  ChatMessage,
  MaintenanceDraft,
  SupportAssetOption,
} from "./ai-support.types";

export const ASSISTANT_NAME = "AI IT Support Assistant";

export const SUGGESTED_QUESTIONS: readonly string[] = [
  "My laptop cannot connect to Wi-Fi.",
  "My computer is running slowly.",
  "My printer is not working.",
  "My keyboard is not responding.",
  "I cannot open an application.",
];

const MAINTENANCE_ELIGIBLE_STATUSES = new Set([
  "REGISTERED",
  "AVAILABLE",
  "ASSIGNED",
]);

export function createWelcomeMessage(): ChatMessage {
  return {
    id: "welcome",
    role: "assistant",
    content:
      "Hello! I'm your AI IT Support Assistant. Select your assigned hardware device above and describe your issue — I'll provide live, step-by-step troubleshooting guidance and help submit a maintenance request if the problem remains unresolved.",
    timestamp: new Date().toISOString(),
    showResolutionActions: false,
  };
}

export function isAssetEligibleForMaintenance(
  asset: SupportAssetOption | null,
): boolean {
  return Boolean(asset && MAINTENANCE_ELIGIBLE_STATUSES.has(asset.status));
}

export function buildMaintenanceDraftFromSession(
  asset: SupportAssetOption | null,
  messages: readonly ChatMessage[],
): MaintenanceDraft {
  const userMessages = messages.filter((m) => m.role === "user");
  const reportedProblem =
    userMessages[0]?.content ??
    "Hardware/software issue reported via AI IT Support Assistant.";

  const attemptedSteps = messages
    .filter(
      (m) =>
        m.role === "assistant" && Array.isArray(m.steps) && m.steps.length > 0,
    )
    .flatMap((m) => m.steps ?? []);

  const uniqueSteps = Array.from(new Set(attemptedSteps));
  const troubleshootingAttempted =
    uniqueSteps.length > 0
      ? uniqueSteps.map((step, i) => `${i + 1}. ${step}`).join("\n")
      : "Guided troubleshooting checks discussed with the AI IT Support Assistant.";

  const followUpNotes =
    userMessages.length > 1
      ? userMessages
          .slice(1)
          .map((m) => `- ${m.content}`)
          .join("\n")
      : "";

  return {
    assetId: asset?.id ?? null,
    assetName: asset?.name ?? "No asset selected",
    assetTag: asset?.assetTag ?? "—",
    deviceType: asset?.deviceType ?? "Hardware",
    assetEligible: isAssetEligibleForMaintenance(asset),
    reportedProblem,
    priority: "MEDIUM",
    majorMaintenance: false,
    troubleshootingAttempted,
    outcomes:
      "Issue remains unresolved after completing guided troubleshooting steps.",
    additionalNotes: followUpNotes,
  };
}

export function formatMaintenanceProblemDescription(
  draft: MaintenanceDraft,
): string {
  const parts = [
    draft.reportedProblem.trim(),
    draft.troubleshootingAttempted.trim()
      ? `\nTroubleshooting attempted:\n${draft.troubleshootingAttempted.trim()}`
      : "",
    draft.outcomes.trim() ? `\nOutcome:\n${draft.outcomes.trim()}` : "",
    draft.additionalNotes.trim()
      ? `\nAdditional notes:\n${draft.additionalNotes.trim()}`
      : "",
  ].filter(Boolean);
  const combined = parts.join("\n").trim();
  return combined.length > 2000 ? combined.slice(0, 1997) + "..." : combined;
}

