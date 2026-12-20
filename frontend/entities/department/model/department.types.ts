import type { CustodianSummary } from "@/entities/employee/model/employee.types";

export interface Department {
  id: number;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentSummary {
  department: Department;
  activeCustodianCount: number;
  totalEmployeeCount: number;
  activeAssignedAssetCount: number;
  pendingConfirmationAssetCount: number;
  totalAssignmentHistoryCount: number;
  custodians: CustodianSummary[];
}

export interface CreateDepartmentPayload {
  code: string;
  name: string;
  description?: string;
}

export interface UpdateDepartmentPayload {
  name: string;
  description?: string;
}

