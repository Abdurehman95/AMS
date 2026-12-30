import type { AssetCondition } from "@/entities/asset/model/asset.types";
import type { AssetAssignment } from "@/entities/assignment/model/assignment.types";
import type { LicenseAllocation } from "@/entities/software/model/software.types";
import type { PaginationParams } from "@/services/types/api.types";

// ---------------------------------------------------------------------------
// 1. Hardware Model Management
// ---------------------------------------------------------------------------
export interface HardwareModel {
  id: number;
  modelCode: string;
  modelName: string;
  manufacturer: string;
  categoryId: number;
  categoryCode: string;
  categoryName: string;
  productNumber: string | null;
  defaultWarrantyMonths: number | null;
  description: string | null;
  active: boolean;
  linkedAssetCount: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateHardwareModelPayload {
  modelCode: string;
  modelName: string;
  manufacturer: string;
  categoryId: number;
  productNumber?: string;
  defaultWarrantyMonths?: number;
  description?: string;
}

export interface UpdateHardwareModelPayload {
  modelName?: string;
  manufacturer?: string;
  categoryId?: number;
  productNumber?: string;
  defaultWarrantyMonths?: number;
  description?: string;
}

// ---------------------------------------------------------------------------
// 2. Location Tracking & Movement History
// ---------------------------------------------------------------------------
export interface LocationRecord {
  id: number;
  code: string;
  name: string;
  parentLocationId: number | null;
  parentLocationName: string | null;
  address: string | null;
  description: string | null;
  active: boolean;
  assetCount: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateLocationPayload {
  code: string;
  name: string;
  parentLocationId?: number;
  address?: string;
  description?: string;
}

export interface UpdateLocationPayload {
  name?: string;
  parentLocationId?: number;
  clearParentLocation?: boolean;
  address?: string;
  description?: string;
}

export interface MoveAssetLocationPayload {
  locationId: number;
  reason: string;
  transferRequestId?: number;
}

export interface AssetLocationHistory {
  id: number;
  assetId: number;
  previousLocationId: number | null;
  previousLocationName: string | null;
  newLocationId: number | null;
  newLocationName: string;
  reason: string;
  effectiveDate: string;
  movedBySubjectId: string;
  transferRequestId: number | null;
}

// ---------------------------------------------------------------------------
// 3. Quantity-Based Inventory (Accessories & Consumables) & Alerts
// ---------------------------------------------------------------------------
export type InventoryItemType = "ACCESSORY" | "CONSUMABLE";
export type InventoryTransactionType =
  | "RECEIVE"
  | "ISSUE"
  | "RETURN"
  | "DAMAGED"
  | "ADJUST"
  | "RESERVE"
  | "RELEASE";
export type InventoryAlertStatus = "OPEN" | "RESOLVED";

export interface InventoryItem {
  id: number;
  sku: string;
  name: string;
  itemType: InventoryItemType;
  categoryId: number | null;
  categoryName: string | null;
  locationId: number | null;
  locationName: string | null;
  description: string | null;
  unitOfMeasure: string;
  availableQuantity: number;
  reservedQuantity: number;
  damagedQuantity: number;
  minimumQuantity: number;
  lowStock: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateInventoryItemPayload {
  name: string;
  itemType: InventoryItemType;
  categoryId?: number;
  locationId?: number;
  description?: string;
  unitOfMeasure?: string;
  initialQuantity: number;
  minimumQuantity: number;
}

export interface UpdateInventoryItemPayload {
  name?: string;
  categoryId?: number;
  locationId?: number;
  description?: string;
  unitOfMeasure?: string;
  minimumQuantity?: number;
  active?: boolean;
}

export interface InventoryTransactionPayload {
  transactionType: InventoryTransactionType;
  quantity: number;
  referenceType?: string;
  referenceId?: string;
  custodianSubjectId?: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface InventoryTransaction {
  id: number;
  inventoryItemId: number;
  sku: string;
  itemName: string;
  transactionType: InventoryTransactionType;
  quantityDelta: number;
  previousAvailable: number | null;
  resultingAvailable: number;
  idempotencyKey: string | null;
  referenceType: string | null;
  referenceId: string | null;
  custodianSubjectId: string | null;
  notes: string | null;
  performedBySubjectId: string;
  occurredAt: string;
}

export interface InventoryAlert {
  id: number;
  inventoryItemId: number;
  sku: string;
  itemName: string;
  itemType: InventoryItemType;
  alertStatus: InventoryAlertStatus;
  availableQuantity: number;
  minimumQuantity: number;
  message: string;
  triggeredAt: string;
  resolvedAt: string | null;
  resolvedBySubjectId: string | null;
}

// ---------------------------------------------------------------------------
// 4. Employee Onboarding Kits
// ---------------------------------------------------------------------------
export type KitItemType = "HARDWARE_MODEL" | "INVENTORY_ITEM";
export type KitIssueStatus = "ISSUED" | "PARTIAL";

export interface KitItemInput {
  itemType: KitItemType;
  hardwareModelId?: number;
  inventoryItemId?: number;
  quantity: number;
  notes?: string;
}

export interface KitItemResponse {
  id: number;
  itemType: KitItemType;
  hardwareModelId: number | null;
  hardwareModelName: string | null;
  inventoryItemId: number | null;
  inventoryItemName: string | null;
  quantity: number;
  notes: string | null;
  categoryId?: number | null;
  categoryName?: string | null;
  maxActivePerEmployee?: number | null;
}

export interface OnboardingKit {
  id: number;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
  items: KitItemResponse[];
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateOnboardingKitPayload {
  code: string;
  name: string;
  description?: string;
  items: KitItemInput[];
}

export interface UpdateOnboardingKitPayload {
  name?: string;
  description?: string;
  active?: boolean;
  items?: KitItemInput[];
}

export interface CandidateAssetSummary {
  assetId: number;
  assetTag: string;
  name: string;
  serialNumber: string | null;
  location: string | null;
}

export interface KitItemAvailability {
  itemType: KitItemType;
  referenceId: number;
  referenceName: string;
  requiredQuantity: number;
  availableQuantity: number;
  sufficient: boolean;
  candidateAssets: CandidateAssetSummary[];
}

export interface KitAvailability {
  kitId: number;
  kitName: string;
  fullyAvailable: boolean;
  items: KitItemAvailability[];
}

export interface IssueOnboardingKitPayload {
  employeeSubjectId: string;
  departmentId: number;
  idempotencyKey?: string;
  selectedAssets?: Array<{ hardwareModelId: number; assetId: number }>;
  allowPartial?: boolean;
  notes?: string;
  exceptionRequestIds?: number[];
}

export interface KitIssueLine {
  id: number;
  itemType: KitItemType;
  hardwareModelId: number | null;
  inventoryItemId: number | null;
  assetId: number | null;
  assetTagSnapshot: string | null;
  assignmentId: number | null;
  quantityIssued: number;
  notes: string | null;
}

export interface OnboardingKitIssue {
  id: number;
  issueReference: string;
  kitId: number;
  kitNameSnapshot: string;
  employeeSubjectId: string;
  departmentId: number;
  departmentCode: string;
  status: KitIssueStatus;
  issuedBySubjectId: string;
  issuedAt: string;
  notes: string | null;
  lines: KitIssueLine[];
}

// ---------------------------------------------------------------------------
// 5. Employee Offboarding & Asset Return Checklist
// ---------------------------------------------------------------------------
export type OffboardingChecklistStatus = "OPEN" | "IN_PROGRESS" | "CLOSED";
export type OffboardingResourceType =
  | "HARDWARE_ASSET"
  | "SOFTWARE_LICENSE"
  | "ACCESSORY";
export type OffboardingItemStatus =
  | "PENDING"
  | "RETURNED"
  | "RELEASED"
  | "MISSING"
  | "DAMAGED"
  | "DISPUTED"
  | "EXCEPTION_APPROVED";

export interface OffboardingChecklistItem {
  id: number;
  resourceType: OffboardingResourceType;
  assetId: number | null;
  assignmentId: number | null;
  licenseAllocationId: number | null;
  inventoryItemId: number | null;
  resourceIdentifier: string;
  resourceName: string;
  expectedQuantity: number;
  returnedQuantity: number;
  status: OffboardingItemStatus;
  recordedCondition: AssetCondition | null;
  exceptionReason: string | null;
  evidenceReference: string | null;
  handledBySubjectId: string | null;
  handledAt: string | null;
  notes: string | null;
}

export interface OffboardingChecklist {
  id: number;
  checklistReference: string;
  employeeSubjectId: string;
  departmentId: number | null;
  departmentCode: string | null;
  initiatedBySubjectId: string;
  status: OffboardingChecklistStatus;
  initiatedAt: string;
  closedAt: string | null;
  closedBySubjectId: string | null;
  notes: string | null;
  totalItems: number;
  resolvedItems: number;
  outstandingItems: number;
  items: OffboardingChecklistItem[];
  deactivationTaskId?: number | null;
  deactivationTaskReference?: string | null;
  deactivationTaskStatus?: DeactivationTaskStatus | null;
  deactivationCompletedBy?: string | null;
  deactivationCompletedAt?: string | null;
}

export type DeactivationTaskStatus =
  | "PENDING_DEACTIVATION"
  | "COMPLETED"
  | "FAILED";

export type DeactivationAttemptOutcome =
  | "STARTED"
  | "COMPLETED"
  | "ALREADY_DISABLED"
  | "FAILED";

export interface OffboardingDeactivationTask {
  id: number;
  taskReference: string;
  offboardingChecklistId: number;
  checklistReference: string;
  employeeId: number | null;
  employeeCode: string | null;
  employeeName: string | null;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  keycloakUserId: string;
  username: string | null;
  email: string | null;
  checklistClosedAt: string;
  checklistClosedBySubjectId: string;
  status: DeactivationTaskStatus;
  inProgress: boolean;
  alreadyDisabled: boolean;
  attemptCount: number;
  completedAt: string | null;
  completedBySubjectId: string | null;
  lastAttemptAt: string | null;
  lastAttemptBySubjectId: string | null;
  failureReason: string | null;
  createdAt: string;
  version: number;
}

export interface OffboardingDeactivationAttempt {
  id: number;
  taskId: number;
  attemptNumber: number;
  attemptedBySubjectId: string;
  outcome: DeactivationAttemptOutcome;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
}

export interface OffboardingDeactivationTaskDetail {
  task: OffboardingDeactivationTask;
  checklist: OffboardingChecklist;
  attempts: OffboardingDeactivationAttempt[];
}

export interface OffboardingDeactivationSummary {
  pendingCount: number;
  completedCount: number;
  failedCount: number;
  unreadNotificationCount: number;
}

export interface AdminNotification {
  id: number;
  recipientRole: string;
  notificationType: string;
  taskId: number | null;
  title: string;
  message: string;
  linkHref: string | null;
  readAt: string | null;
  readBySubjectId: string | null;
  createdAt: string;
}

export interface InitiateOffboardingPayload {
  employeeSubjectId: string;
  notes?: string;
}

export interface ResolveOffboardingItemPayload {
  actionStatus: OffboardingItemStatus;
  returnedQuantity?: number;
  condition?: AssetCondition;
  exceptionReason?: string;
  evidenceReference?: string;
  notes?: string;
}

// ---------------------------------------------------------------------------
// 6. Consolidated Employee Asset Summary & Recent Activity
// ---------------------------------------------------------------------------
export interface AssignedAccessoryHolding {
  inventoryItemId: number;
  sku: string;
  name: string;
  unitOfMeasure: string;
  netQuantity: number;
  lastIssuedAt: string;
}

export type ActivityScope =
  | "ADMIN"
  | "RECEIVING"
  | "ASSET"
  | "CUSTODIAN"
  | "APPROVAL"
  | "AUDIT";

export interface OperationalActivity {
  id: number;
  eventId: string;
  eventType: string;
  actorSubjectId: string;
  scope: ActivityScope;
  entityType: string;
  entityId: string;
  resourceReference: string | null;
  targetSubjectId: string | null;
  summary: string;
  outcome: string;
  occurredAt: string;
}

export interface MaintenanceActivity {
  id: number;
  eventId: string;
  eventType: string;
  actorSubjectId: string;
  entityType: string;
  entityId: string;
  requestReference: string | null;
  assetId: number | null;
  summary: string;
  outcome: string;
  occurredAt: string;
}

export interface EmployeeAssetSummary {
  keycloakUserId: string;
  employeeId: number | null;
  employeeCode: string | null;
  fullName: string;
  email: string | null;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  active: boolean;
  activeHardwareAssignments: AssetAssignment[];
  activeLicenseAllocations: LicenseAllocation[];
  assignedAccessories: AssignedAccessoryHolding[];
  historicalAssignments: AssetAssignment[];
  releasedLicenseAllocations: LicenseAllocation[];
  recentActivity: OperationalActivity[];
}

export interface HardwareModelSearchParams extends PaginationParams {
  query?: string;
  categoryId?: number;
  active?: boolean;
}

export interface LocationSearchParams extends PaginationParams {
  query?: string;
  active?: boolean;
}

export interface InventorySearchParams extends PaginationParams {
  query?: string;
  itemType?: InventoryItemType;
  lowStockOnly?: boolean;
  active?: boolean;
}

export interface ActivitySearchParams extends PaginationParams {
  scope?: ActivityScope;
  eventType?: string;
  entityType?: string;
  entityId?: string;
}

