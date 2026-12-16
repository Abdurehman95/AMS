export interface Employee {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  keycloakUserId: string | null;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateEmployeePayload {
  employeeCode: string;
  fullName: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  departmentId?: number;
  keycloakUserId?: string;
}

export interface UpdateEmployeePayload {
  fullName: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  departmentId?: number;
  keycloakUserId?: string;
}

