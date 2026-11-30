import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowRightLeft, History, Plus, Search, Users } from 'lucide-react';
import { AppShell, SidebarHint } from '../../components/Layout';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Spinner,
  formatDate,
  formatValue,
  statusTone,
  useToast,
} from '../../components/ui';
import { apiRequest, errorMessage } from '../../api/client';
import type { Company, CompanyAssignment, Employee } from '../../types';

interface HistoryEntry {
  id: string;
  action: string;
  module: string;
  oldValues: unknown;
  newValues: unknown;
  reason: string | null;
  createdAt: string;
}

export function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[] | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [transferTarget, setTransferTarget] = useState<Employee | null>(null);
  const [historyTarget, setHistoryTarget] = useState<Employee | null>(null);
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [form, setForm] = useState({ fullName: '', email: '', companyId: '', department: '', designation: '', joiningDate: '' });
  const [transferCompany, setTransferCompany] = useState('');
  const [assignmentForm, setAssignmentForm] = useState({ effectiveFrom: '', effectiveTo: '', reason: '' });
  const [assignments, setAssignments] = useState<CompanyAssignment[] | null>(null);
  const [previewDate, setPreviewDate] = useState(new Date().toISOString().slice(0, 10));
  const [companyPreview, setCompanyPreview] = useState<{ date: string; companyId: string | null; companyName: string; homeCompanyId: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = useCallback(() => {
    const query = new URLSearchParams();
    if (search.trim()) query.set('search', search.trim());
    if (companyFilter) query.set('companyId', companyFilter);
    if (statusFilter) query.set('status', statusFilter);
    apiRequest<{ employees: Employee[] }>(`/organizations/current/employees?${query.toString()}`)
      .then(({ data }) => setEmployees(data.employees))
      .catch((caught) => {
        toast('error', errorMessage(caught));
        setEmployees([]);
      });
  }, [search, companyFilter, statusFilter, toast]);

  useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    apiRequest<{ companies: Company[] }>('/organizations/current/companies')
      .then(({ data }) => setCompanies(data.companies))
      .catch(() => undefined);
  }, []);

  async function createEmployee(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/organizations/current/employees', {
        method: 'POST',
        body: {
          fullName: form.fullName,
          email: form.email || undefined,
          companyId: form.companyId || null,
          department: form.department || undefined,
          designation: form.designation || undefined,
          joiningDate: form.joiningDate || undefined,
        },
      });
      toast('success', 'Employee added');
      setCreateOpen(false);
      setForm({ fullName: '', email: '', companyId: '', department: '', designation: '', joiningDate: '' });
      load();
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function loadCompanyPreview(employeeId: string, date: string) {
    try {
      const { data } = await apiRequest<{ date: string; companyId: string | null; companyName: string; homeCompanyId: string | null }>(
        `/organizations/current/employees/${employeeId}/company?date=${date}`,
      );
      setCompanyPreview(data);
    } catch (caught) {
      toast('error', errorMessage(caught));
      setCompanyPreview(null);
    }
  }

  async function openAssignment(employee: Employee) {
    setTransferTarget(employee);
    setTransferCompany(employee.companyId ?? '');
    setAssignmentForm({
      effectiveFrom: new Date().toISOString().slice(0, 10),
      effectiveTo: '',
      reason: '',
    });
    setAssignments(null);
    setPreviewDate(new Date().toISOString().slice(0, 10));
    void loadCompanyPreview(employee.id, new Date().toISOString().slice(0, 10));
    try {
      const { data } = await apiRequest<{ assignments: CompanyAssignment[] }>(
        `/organizations/current/employees/${employee.id}/assignments`,
      );
      setAssignments(data.assignments);
    } catch (caught) {
      toast('error', errorMessage(caught));
      setAssignments([]);
    }
  }

  async function saveAssignment() {
    if (!transferTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/organizations/current/employees/${transferTarget.id}/assignments`, {
        method: 'POST',
        body: {
          companyId: transferCompany || null,
          effectiveFrom: assignmentForm.effectiveFrom,
          effectiveTo: assignmentForm.effectiveTo || null,
          reason: assignmentForm.reason || undefined,
        },
      });
      toast('success', 'Company assignment saved — attendance and payroll will use it for those dates');
      setTransferTarget(null);
      load();
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(employee: Employee) {
    const status = employee.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiRequest(`/organizations/current/employees/${employee.id}/status`, { method: 'PATCH', body: { status } });
      toast('success', `Employee marked ${status.toLowerCase()}`);
      load();
    } catch (caught) {
      toast('error', errorMessage(caught));
    }
  }

  async function openHistory(employee: Employee) {
    setHistoryTarget(employee);
    setHistory(null);
    try {
      const { data } = await apiRequest<{ history: HistoryEntry[] }>(`/organizations/current/employees/${employee.id}/history`);
      setHistory(data.history);
    } catch (caught) {
      toast('error', errorMessage(caught));
      setHistory([]);
    }
  }

  const companyName = (id: string | null) => (id ? companies.find((company) => company.id === id)?.name ?? 'Unknown' : 'Organization (direct)');

  return (
    <AppShell variant="organization" title="Employees" subtitle="Central employee records with preserved history">
      <div className="space-y-6">
        <SidebarHint
          icon={<Users className="h-5 w-5" />}
          title="Historical records are never overwritten"
          text="Transfers, status changes and salary revisions append to the employee history instead of replacing previous values."
        />
        <Card>
          <CardHeader
            title="Employee directory"
            description={`${employees?.length ?? 0} records`}
            action={<Button onClick={() => setCreateOpen(true)} icon={<Plus className="h-4 w-4" />}>Add employee</Button>}
          />
          <div className="flex flex-wrap gap-3 border-b border-slate-100 px-5 py-4">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, code or email" className="pl-10" />
            </div>
            <Select value={companyFilter} onChange={(e) => setCompanyFilter(e.target.value)} className="w-auto min-w-[180px]">
              <option value="">All companies</option>
              <option value="NONE">Direct to organization</option>
              {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
            </Select>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto min-w-[140px]">
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </div>
          {!employees ? <Spinner /> : employees.length === 0 ? (
            <EmptyState title="No employees found" description="Add employees directly or import them in bulk in a later phase." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-5 py-3">Code</th>
                    <th className="px-5 py-3">Company</th>
                    <th className="px-5 py-3">Department</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {employees.map((employee) => (
                    <tr key={employee.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-800">{employee.fullName}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{employee.email ?? '—'}</p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600">{employee.employeeCode}</td>
                      <td className="px-5 py-3.5 text-slate-600">{companyName(employee.companyId)}</td>
                      <td className="px-5 py-3.5 text-slate-600">{employee.department ?? '—'}</td>
                      <td className="px-5 py-3.5"><Badge tone={statusTone(employee.status)}>{employee.status}</Badge></td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openHistory(employee)} icon={<History className="h-3.5 w-3.5" />}>History</Button>
                          <Button variant="ghost" size="sm" onClick={() => openAssignment(employee)} icon={<ArrowRightLeft className="h-3.5 w-3.5" />}>Assign company</Button>
                          <Button variant="ghost" size="sm" onClick={() => toggleStatus(employee)}>{employee.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add employee" description="The employee code is generated using the effective configuration.">
        <form onSubmit={createEmployee} className="space-y-4">
          <Field label="Full name" htmlFor="emp-name" required>
            <Input id="emp-name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Riya Sharma" />
          </Field>
          <Field label="Email" htmlFor="emp-email">
            <Input id="emp-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="riya@company.com" />
          </Field>
          <Field label="Company" htmlFor="emp-company" hint="Leave empty to assign directly to the organization">
            <Select id="emp-company" value={form.companyId} onChange={(e) => setForm({ ...form, companyId: e.target.value })}>
              <option value="">Organization (direct)</option>
              {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Department" htmlFor="emp-dept"><Input id="emp-dept" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Engineering" /></Field>
            <Field label="Designation" htmlFor="emp-desig"><Input id="emp-desig" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Software Engineer" /></Field>
          </div>
          <Field label="Joining date" htmlFor="emp-joining"><Input id="emp-joining" type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Add employee</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(transferTarget)}
        onClose={() => setTransferTarget(null)}
        title="Assign employee to a company"
        description="Use an end date for a temporary move (even a single day). Overlapping ranges are closed automatically."
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600"><strong>{transferTarget?.fullName}</strong> will work for:</p>
          <Field label="Company">
            <Select value={transferCompany} onChange={(e) => setTransferCompany(e.target.value)}>
              <option value="">Organization (direct)</option>
              {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From date" htmlFor="assignment-from" required>
              <Input id="assignment-from" type="date" required value={assignmentForm.effectiveFrom} onChange={(e) => setAssignmentForm({ ...assignmentForm, effectiveFrom: e.target.value })} />
            </Field>
            <Field label="To date (optional)" htmlFor="assignment-to" hint="Leave empty for a permanent assignment">
              <Input id="assignment-to" type="date" value={assignmentForm.effectiveTo} onChange={(e) => setAssignmentForm({ ...assignmentForm, effectiveTo: e.target.value })} />
            </Field>
          </div>
          <Field label="Reason" htmlFor="assignment-reason">
            <Input id="assignment-reason" value={assignmentForm.reason} onChange={(e) => setAssignmentForm({ ...assignmentForm, reason: e.target.value })} placeholder="e.g. One-day project support" />
          </Field>

          <div className="rounded-lg border border-brand-100 bg-brand-50/60 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-800">Which company on a given day?</p>
            <p className="mt-1 text-xs text-brand-800/80">Pick any date — the effective assignment, not today's company, is used for attendance and payroll.</p>
            <div className="mt-2 flex items-center gap-2">
              <Input
                type="date"
                value={previewDate}
                onChange={(e) => {
                  setPreviewDate(e.target.value);
                  if (transferTarget) void loadCompanyPreview(transferTarget.id, e.target.value);
                }}
                className="max-w-[220px]"
              />
              {companyPreview && (
                <span className="text-sm font-semibold text-brand-900">
                  {companyPreview.companyName}
                  {companyPreview.companyId === companyPreview.homeCompanyId && <span className="ml-1 font-normal text-brand-700">(home company)</span>}
                </span>
              )}
            </div>
          </div>

          {assignments && assignments.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Existing assignments</p>
              <div className="space-y-1 text-xs text-slate-600">
                {assignments.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2">
                    <span>{companyName(item.companyId)}{item.reason ? ` · ${item.reason}` : ''}</span>
                    <span className="font-mono">{item.effectiveFrom} → {item.effectiveTo ?? 'ongoing'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTransferTarget(null)}>Cancel</Button>
            <Button loading={busy} onClick={saveAssignment}>Save assignment</Button>
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(historyTarget)} onClose={() => setHistoryTarget(null)} title="Employment history" description={historyTarget?.fullName}>
        {!history ? <Spinner /> : history.length === 0 ? <EmptyState title="No history yet" /> : (
          <div className="space-y-4">
            {history.map((entry) => (
              <div key={entry.id} className="border-l-2 border-brand-200 pl-4">
                <p className="text-sm font-semibold text-slate-800">{entry.action.replaceAll('_', ' ')}</p>
                <p className="text-xs text-slate-500">{formatDate(entry.createdAt)}</p>
                {entry.newValues ? <pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2 text-xs text-slate-600">{formatValue(entry.newValues)}</pre> : null}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
