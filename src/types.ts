export type OrgStatus = 'PENDING' | 'APPROVED' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED' | 'ARCHIVED';

export interface StatusEntry {
  status: OrgStatus;
  changedBy: string | null;
  changedAt: string;
  reason?: string;
}

export interface Organization {
  id: string;
  code: string;
  name: string;
  legalName: string | null;
  email: string;
  phone: string | null;
  address: Record<string, string>;
  adminName: string;
  adminEmail: string;
  adminPhone: string | null;
  status: OrgStatus;
  statusHistory: StatusEntry[];
  rejectionReason: string | null;
  approvedAt: string | null;
  adminUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  organizationId: string | null;
  organization: Organization | null;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
}

export interface AuthResult {
  user: SafeUser;
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: string;
}

export interface Company {
  id: string;
  code: string;
  name: string;
  status: string;
  settings: Record<string, unknown>;
  createdAt: string;
}

export interface Employee {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string | null;
  companyId: string | null;
  department: string | null;
  designation: string | null;
  status: string;
  joiningDate: string | null;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  companyId: string | null;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  status: string;
  hours: number;
  remarks: string | null;
  source: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceCorrection {
  id: string;
  recordId: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  date: string;
  requestedBy: string;
  reason: string;
  changes: { checkIn?: string | null; checkOut?: string | null; status?: string | null; remarks?: string | null };
  previous: { checkIn: string | null; checkOut: string | null; status: string };
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decisionNote: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface CompanyAssignment {
  id: string;
  companyId: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  reason: string | null;
  createdAt: string;
}

export interface PayrollSettings {
  id: string;
  companyId: string | null;
  effectiveFrom: string;
  version: number;
  payFrequency: 'MONTHLY' | 'FORTNIGHTLY' | 'WEEKLY' | 'CUSTOM';
  cutoffDays: number[];
  currency: string;
  workingDaysPerMonth: number;
  prorateByAttendance: boolean;
  components: Array<{
    code: string;
    label: string;
    type: 'EARNING' | 'DEDUCTION';
    calculation: 'FIXED' | 'PERCENTAGE' | 'FORMULA';
    value: number | string;
    base?: string;
    effectiveFrom?: string;
    appliesToCompany?: string | null;
    statutory?: boolean;
  }>;
  statutory: Record<string, {
    enabled: boolean;
    percentage?: number;
    baseComponent?: string;
    ceiling?: number;
    slabs?: Array<{ from: number; to: number | null; amount: number }>;
  }>;
  createdAt: string;
}

export interface PayrollPreviewRow {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  companyId: string | null;
  companyDays: Record<string, number>;
  paidDays: number;
  prorationFactor: number;
  attendanceRecords: number;
  currency: string;
  earnings: Array<{ code: string; label: string; amount: number; calculation: string }>;
  deductions: Array<{ code: string; label: string; amount: number; calculation: string }>;
  grossEarnings: number;
  totalDeductions: number;
  netPay: number;
  settingsSource: string;
  payFrequency: string;
  period: { start: string; end: string };
}

export interface PayrollPreview {
  period: { start: string; end: string };
  frequency: string;
  cutoffDays: number[];
  rows: PayrollPreviewRow[];
}

export interface EmployeeSalary {
  id: string;
  employeeId: string;
  amounts: Record<string, number>;
  effectiveFrom: string;
  effectiveTo: string | null;
  currency: string | null;
}

export interface EffectiveSetting {
  key: string;
  value: unknown;
  source: 'GLOBAL' | 'ORGANIZATION' | 'COMPANY';
  sourceLabel: string;
  overridden: boolean;
  version: number | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface AuditEntry {
  id: string;
  organizationId: string | null;
  actorId: string | null;
  actorRole: string | null;
  module: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  oldValues: unknown;
  newValues: unknown;
  reason: string | null;
  ip: string | null;
  createdAt: string;
}

export interface PlatformOverview {
  organizations: {
    total: number;
    pending: number;
    approved: number;
    active: number;
    rejected: number;
    suspended: number;
  };
  totals: { users: number; employees: number };
  recentOrganizations: Array<{
    id: string;
    name: string;
    code: string;
    status: OrgStatus;
    adminEmail: string;
    createdAt: string;
  }>;
}

export interface OrgOverview {
  companies: { total: number; active: number };
  employees: { total: number; active: number; inactive: number };
  users: number;
  departmentDistribution: Array<{ department: string; count: number }>;
}
