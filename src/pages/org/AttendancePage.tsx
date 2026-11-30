import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck2, CalendarDays, ClipboardCheck, Plus, Search } from 'lucide-react';
import { AppShell, SidebarHint } from '../../components/Layout';
import { AttendanceCalendar } from '../../components/AttendanceCalendar';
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
  prettyKey,
  useToast,
} from '../../components/ui';
import { apiRequest, errorMessage } from '../../api/client';
import type { AttendanceCorrection, AttendanceRecord, Company, Employee } from '../../types';

function recordTone(status: string): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'PRESENT') return 'success';
  if (status === 'HALF_DAY') return 'warning';
  if (status === 'ABSENT') return 'danger';
  return 'info';
}

export function AttendancePage() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'calendar' | 'records' | 'corrections'>('calendar');
  const [records, setRecords] = useState<AttendanceRecord[] | null>(null);
  const [corrections, setCorrections] = useState<AttendanceCorrection[] | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ employeeId: '', date: '', checkIn: '', checkOut: '', status: 'PRESENT', remarks: '' });
  const [correctionTarget, setCorrectionTarget] = useState<AttendanceRecord | null>(null);
  const [correctionForm, setCorrectionForm] = useState({ checkIn: '', checkOut: '', status: '', remarks: '', reason: '' });
  const [reviewTarget, setReviewTarget] = useState<AttendanceCorrection | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [calendarRefresh, setCalendarRefresh] = useState(0);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState<{ employeeId: string; date: string } | null>(null);
  const [assignForm, setAssignForm] = useState({ companyId: '', effectiveTo: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const handledReview = useRef<string | null>(null);
  const toast = useToast();

  const loadRecords = useCallback(() => {
    const query = new URLSearchParams();
    if (dateFrom) query.set('dateFrom', dateFrom);
    if (dateTo) query.set('dateTo', dateTo);
    if (statusFilter) query.set('status', statusFilter);
    apiRequest<{ records: AttendanceRecord[] }>(`/organizations/current/attendance?${query.toString()}`)
      .then(({ data }) => setRecords(data.records))
      .catch((caught) => {
        toast('error', errorMessage(caught));
        setRecords([]);
      });
  }, [dateFrom, dateTo, statusFilter, toast]);

  const loadCorrections = useCallback(() => {
    apiRequest<{ corrections: AttendanceCorrection[] }>('/organizations/current/attendance/corrections')
      .then(({ data }) => setCorrections(data.corrections))
      .catch((caught) => {
        toast('error', errorMessage(caught));
        setCorrections([]);
      });
  }, [toast]);

  useEffect(() => {
    loadRecords();
    loadCorrections();
    apiRequest<{ employees: Employee[] }>('/organizations/current/employees')
      .then(({ data }) => setEmployees(data.employees))
      .catch(() => undefined);
    apiRequest<{ companies: Company[] }>('/organizations/current/companies')
      .then(({ data }) => setCompanies(data.companies))
      .catch(() => undefined);
  }, [loadRecords, loadCorrections]);

  // Approver deep link from the emailed request: /app/attendance?review=<id>
  useEffect(() => {
    const reviewId = params.get('review');
    if (!reviewId || !corrections || handledReview.current === reviewId) return;
    const found = corrections.find((item) => item.id === reviewId);
    if (found) {
      handledReview.current = reviewId;
      setTab('corrections');
      setReviewTarget(found);
      setReviewNote('');
      setParams({}, { replace: true });
    }
  }, [params, corrections, setParams]);

  async function addRecord(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/organizations/current/attendance', {
        method: 'POST',
        body: {
          employeeId: form.employeeId,
          date: form.date,
          checkIn: form.checkIn || null,
          checkOut: form.checkOut || null,
          status: form.status,
          remarks: form.remarks || undefined,
        },
      });
      toast('success', 'Attendance record saved');
      setAddOpen(false);
      setForm({ employeeId: '', date: '', checkIn: '', checkOut: '', status: 'PRESENT', remarks: '' });
      loadRecords();
      setCalendarRefresh((current) => current + 1);
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitCorrection(event: FormEvent) {
    event.preventDefault();
    if (!correctionTarget) return;
    const changes: Record<string, string | null> = {};
    if (correctionForm.checkIn) changes.checkIn = correctionForm.checkIn;
    if (correctionForm.checkOut) changes.checkOut = correctionForm.checkOut;
    if (correctionForm.status) changes.status = correctionForm.status;
    if (correctionForm.remarks) changes.remarks = correctionForm.remarks;
    setBusy(true);
    try {
      await apiRequest(`/organizations/current/attendance/${correctionTarget.id}/correction`, {
        method: 'POST',
        body: { reason: correctionForm.reason, changes },
      });
      toast('success', 'Correction submitted — approvers were notified by email');
      setCorrectionTarget(null);
      setCorrectionForm({ checkIn: '', checkOut: '', status: '', remarks: '', reason: '' });
      loadCorrections();
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function decide(action: 'approve' | 'reject') {
    if (!reviewTarget) return;
    if (action === 'reject' && reviewNote.trim().length < 3) {
      toast('error', 'Please enter a rejection reason (at least 3 characters)');
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/organizations/current/attendance/corrections/${reviewTarget.id}/${action}`, {
        method: 'POST',
        body: { note: reviewNote.trim() || undefined },
      });
      toast('success', `Correction ${action === 'approve' ? 'approved' : 'rejected'} — requester notified by email`);
      setReviewTarget(null);
      setReviewNote('');
      loadCorrections();
      loadRecords();
      setCalendarRefresh((current) => current + 1);
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  function markAttendanceOnDate(employeeId: string, date: string) {
    setForm((current) => ({ ...current, employeeId, date }));
    setAddOpen(true);
  }

  function assignCompanyOnDate(employeeId: string, date: string) {
    setAssignTarget({ employeeId, date });
    setAssignForm({ companyId: '', effectiveTo: date, reason: '' });
    setAssignOpen(true);
  }

  async function saveDateAssignment() {
    if (!assignTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/organizations/current/employees/${assignTarget.employeeId}/assignments`, {
        method: 'POST',
        body: {
          companyId: assignForm.companyId || null,
          effectiveFrom: assignTarget.date,
          effectiveTo: assignForm.effectiveTo || null,
          reason: assignForm.reason || undefined,
        },
      });
      toast('success', 'Company assignment saved for that date');
      setAssignOpen(false);
      loadRecords();
      setCalendarRefresh((current) => current + 1);
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  const pendingCount = corrections?.filter((item) => item.status === 'PENDING').length ?? 0;

  return (
    <AppShell variant="organization" title="Attendance" subtitle="Records, corrections and approval workflow">
      <div className="space-y-6">
        <SidebarHint
          icon={<ClipboardCheck className="h-5 w-5" />}
          title="Corrections go through approval"
          text="Employees and HR can request changes. Approvers get an email with a direct review link; every decision is audited and emailed back to the requester."
        />

        <Card>
          <CardHeader
            title="Attendance workspace"
            description={`${records?.length ?? 0} records · ${pendingCount} pending corrections`}
            action={
              <div className="flex items-center gap-2 rounded-lg bg-slate-100 p-1">
                <button
                  onClick={() => setTab('calendar')}
                  className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium ${tab === 'calendar' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                >
                  <CalendarDays className="h-4 w-4" /> Calendar
                </button>
                <button
                  onClick={() => setTab('records')}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === 'records' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                >
                  Records
                </button>
                <button
                  onClick={() => setTab('corrections')}
                  className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium ${tab === 'corrections' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                >
                  Corrections
                  {pendingCount > 0 && <span className="rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">{pendingCount}</span>}
                </button>
              </div>
            }
          />

          {tab === 'calendar' ? (
            <div className="p-5">
              <AttendanceCalendar
                employees={employees}
                companies={companies}
                onMarkAttendance={markAttendanceOnDate}
                onAssignCompany={assignCompanyOnDate}
                refreshKey={calendarRefresh}
              />
            </div>
          ) : tab === 'records' ? (
            <>
              <div className="flex flex-wrap gap-3 border-b border-slate-100 px-5 py-4">
                <div className="relative min-w-[180px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} type="date" className="pl-3" aria-label="From date" />
                </div>
                <Input value={dateTo} onChange={(e) => setDateTo(e.target.value)} type="date" aria-label="To date" />
                <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto min-w-[150px]">
                  <option value="">All statuses</option>
                  <option value="PRESENT">Present</option>
                  <option value="HALF_DAY">Half day</option>
                  <option value="ABSENT">Absent</option>
                  <option value="LEAVE">Leave</option>
                </Select>
                <Button onClick={() => setAddOpen(true)} icon={<Plus className="h-4 w-4" />}>Add record</Button>
              </div>
              {!records ? <Spinner /> : records.length === 0 ? (
                <EmptyState title="No attendance records" description="Add a manual record to get started." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-3">Employee</th>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Check in</th>
                        <th className="px-5 py-3">Check out</th>
                        <th className="px-5 py-3">Hours</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {records.map((record) => (
                        <tr key={record.id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-800">{record.employeeName}</p>
                            <p className="mt-0.5 font-mono text-xs text-slate-500">{record.employeeCode}</p>
                          </td>
                          <td className="px-5 py-3.5 text-slate-600">{record.date}</td>
                          <td className="px-5 py-3.5 font-mono text-slate-600">{record.checkIn ?? '—'}</td>
                          <td className="px-5 py-3.5 font-mono text-slate-600">{record.checkOut ?? '—'}</td>
                          <td className="px-5 py-3.5 text-slate-600">{record.hours}</td>
                          <td className="px-5 py-3.5"><Badge tone={recordTone(record.status)}>{record.status.replaceAll('_', ' ')}</Badge></td>
                          <td className="px-5 py-3.5 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setCorrectionTarget(record);
                                setCorrectionForm({ checkIn: '', checkOut: '', status: '', remarks: '', reason: '' });
                              }}
                              icon={<CalendarCheck2 className="h-3.5 w-3.5" />}
                            >
                              Request correction
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            !corrections ? <Spinner /> : corrections.length === 0 ? (
              <EmptyState title="No corrections" description="Correction requests and their approval history appear here." />
            ) : (
              <div className="divide-y divide-slate-100">
                {corrections.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-800">{item.employeeName}</p>
                        <Badge tone={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'danger' : 'warning'}>{item.status}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{item.date} · requested {formatDate(item.createdAt)}</p>
                      <p className="mt-1 text-sm text-slate-600">Reason: {item.reason}</p>
                      <p className="mt-1 font-mono text-xs text-slate-500">
                        {item.previous.checkIn ?? '—'} → {item.changes.checkIn ?? item.previous.checkIn ?? '—'} ·{' '}
                        {item.previous.checkOut ?? '—'} → {item.changes.checkOut ?? item.previous.checkOut ?? '—'}
                        {item.changes.status ? ` · ${item.previous.status} → ${item.changes.status}` : ''}
                      </p>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => { setReviewTarget(item); setReviewNote(''); }}>
                      {item.status === 'PENDING' ? 'Review' : 'View decision'}
                    </Button>
                  </div>
                ))}
              </div>
            )
          )}
        </Card>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add attendance record" description="Manual entries are attributed to the signed-in user and audited.">
        <form onSubmit={addRecord} className="space-y-4">
          <Field label="Employee" htmlFor="att-employee" required>
            <Select id="att-employee" required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
              <option value="">Select employee</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.fullName} · {employee.employeeCode}</option>)}
            </Select>
          </Field>
          <Field label="Date" htmlFor="att-date" required>
            <Input id="att-date" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Check in" htmlFor="att-in"><Input id="att-in" type="time" value={form.checkIn} onChange={(e) => setForm({ ...form, checkIn: e.target.value })} /></Field>
            <Field label="Check out" htmlFor="att-out"><Input id="att-out" type="time" value={form.checkOut} onChange={(e) => setForm({ ...form, checkOut: e.target.value })} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status" htmlFor="att-status">
              <Select id="att-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="PRESENT">Present</option>
                <option value="HALF_DAY">Half day</option>
                <option value="ABSENT">Absent</option>
                <option value="LEAVE">Leave</option>
              </Select>
            </Field>
            <Field label="Remarks" htmlFor="att-remarks"><Input id="att-remarks" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} placeholder="Optional" /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Save record</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Move company for this date"
        description={assignTarget ? `${employees.find((e) => e.id === assignTarget.employeeId)?.fullName ?? 'Employee'} · ${assignTarget.date}` : undefined}
      >
        <div className="space-y-4">
          <Field label="Company">
            <Select value={assignForm.companyId} onChange={(e) => setAssignForm({ ...assignForm, companyId: e.target.value })}>
              <option value="">Organization (direct)</option>
              {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
            </Select>
          </Field>
          <Field label="To date" htmlFor="assign-to" hint="Same date = one-day move; leave empty = ongoing from the selected date">
            <Input id="assign-to" type="date" value={assignForm.effectiveTo} onChange={(e) => setAssignForm({ ...assignForm, effectiveTo: e.target.value })} />
          </Field>
          <Field label="Reason" htmlFor="assign-reason">
            <Input id="assign-reason" value={assignForm.reason} onChange={(e) => setAssignForm({ ...assignForm, reason: e.target.value })} placeholder="e.g. Supporting another branch" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button loading={busy} onClick={saveDateAssignment}>Save assignment</Button>
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(correctionTarget)} onClose={() => setCorrectionTarget(null)} title="Request attendance correction" description={correctionTarget ? `${correctionTarget.employeeName} · ${correctionTarget.date}` : undefined}>
        <form onSubmit={submitCorrection} className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            Current: check in <strong>{correctionTarget?.checkIn ?? '—'}</strong>, check out <strong>{correctionTarget?.checkOut ?? '—'}</strong>, status <strong>{correctionTarget?.status}</strong>. Leave a field empty to keep it unchanged.
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New check in" htmlFor="cor-in"><Input id="cor-in" type="time" value={correctionForm.checkIn} onChange={(e) => setCorrectionForm({ ...correctionForm, checkIn: e.target.value })} /></Field>
            <Field label="New check out" htmlFor="cor-out"><Input id="cor-out" type="time" value={correctionForm.checkOut} onChange={(e) => setCorrectionForm({ ...correctionForm, checkOut: e.target.value })} /></Field>
          </div>
          <Field label="New status" htmlFor="cor-status">
            <Select id="cor-status" value={correctionForm.status} onChange={(e) => setCorrectionForm({ ...correctionForm, status: e.target.value })}>
              <option value="">Keep current</option>
              <option value="PRESENT">Present</option>
              <option value="HALF_DAY">Half day</option>
              <option value="ABSENT">Absent</option>
              <option value="LEAVE">Leave</option>
            </Select>
          </Field>
          <Field label="New remarks" htmlFor="cor-remarks"><Input id="cor-remarks" value={correctionForm.remarks} onChange={(e) => setCorrectionForm({ ...correctionForm, remarks: e.target.value })} /></Field>
          <Field label="Reason" htmlFor="cor-reason" required>
            <Input id="cor-reason" required minLength={3} value={correctionForm.reason} onChange={(e) => setCorrectionForm({ ...correctionForm, reason: e.target.value })} placeholder="Why is this correction needed?" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCorrectionTarget(null)}>Cancel</Button>
            <Button type="submit" loading={busy}>Submit for approval</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(reviewTarget)} onClose={() => setReviewTarget(null)} title={reviewTarget?.status === 'PENDING' ? 'Review correction' : 'Correction decision'} description={reviewTarget ? `${reviewTarget.employeeName} · ${reviewTarget.date}` : undefined}>
        {reviewTarget && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
              <p><span className="text-slate-500">Reason:</span> {reviewTarget.reason}</p>
              <div className="mt-2">
                <p className="text-slate-500">Requested changes:</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {Object.entries(reviewTarget.changes).map(([key, value]) => (
                    <span key={key} className="rounded bg-white px-2 py-1 text-xs text-slate-700 ring-1 ring-slate-200">
                      {prettyKey(key)}: <strong>{value === null || value === '' ? 'cleared' : String(value)}</strong>
                    </span>
                  ))}
                </div>
              </div>
              <p className="mt-1"><span className="text-slate-500">Status:</span> {reviewTarget.status}</p>
              {reviewTarget.decisionNote && <p className="mt-1"><span className="text-slate-500">Decision note:</span> {reviewTarget.decisionNote}</p>}
            </div>
            {reviewTarget.status === 'PENDING' ? (
              <>
                <Field label="Decision note" htmlFor="decision-note" hint="Required when rejecting; optional when approving">
                  <Input id="decision-note" value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="Add a note for the requester" />
                </Field>
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setReviewTarget(null)}>Cancel</Button>
                  <Button variant="danger" loading={busy} onClick={() => decide('reject')}>Reject</Button>
                  <Button variant="success" loading={busy} onClick={() => decide('approve')}>Approve & apply</Button>
                </div>
              </>
            ) : (
              <div className="flex justify-end"><Button variant="secondary" onClick={() => setReviewTarget(null)}>Close</Button></div>
            )}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
