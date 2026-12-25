import type { AssetStatus } from "@/entities/asset/model/asset.types";
import type { MaintenancePriority } from "@/entities/maintenance/model/maintenance.types";

export interface SupportAssetOption {
  id: number;
  name: string;
  assetTag: string;
  deviceType: string;
  status: AssetStatus;
}

export type ChatMessageRole = "assistant" | "user";

export type ChatResolutionState = "pending" | "solved" | "unresolved";

export interface ChatMessage {
  id: string;
  role: ChatMessageRole;
  content: string;
  steps?: string[];
  followUpPrompt?: string;
  model?: string;
  timestamp: string;
  showResolutionActions?: boolean;
  resolutionState?: ChatResolutionState;
}

export interface MaintenanceDraft {
  assetId: number | null;
  assetName: string;
  assetTag: string;
  deviceType: string;
  assetEligible: boolean;
  reportedProblem: string;
  priority: MaintenancePriority;
  majorMaintenance: boolean;
  troubleshootingAttempted: string;
  outcomes: string;
  additionalNotes: string;
}
