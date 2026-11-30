import { useEffect, useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge, Button, Card, Field, Select, Spinner, cn } from './ui';
import { apiRequest, errorMessage } from '../api/client';
import { useToast } from './ui';
import type { AttendanceRecord, Company, CompanyAssignment, Employee } from '../types';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface Props {
  employees: Employee[];
  companies: Company[];
  onMarkAttendance: (employeeId: string, date: string) => void;
  onAssignCompany: (employeeId: string, date: string) => void;
  refreshKey: number;
}

export function AttendanceCalendar({ employees, companies, onMarkAttendance, onAssignCompany, refreshKey }: Props) {
  const toast = useToast();
  const [month, setMonth] = useState(() => new Date());
  const [employeeId, setEmployeeId] = useState('');
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [assignments, setAssignments] = useState<CompanyAssignment[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!employeeId && employees.length > 0) setEmployeeId(employees[0].id);
  }, [employees, employeeId]);

  useEffect(() => {
    if (!employeeId) return;
    const from = format(startOfWeek(startOfMonth(month), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const to = format(endOfWeek(endOfMonth(month), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    setLoading(true);
    Promise.all([
      apiRequest<{ records: AttendanceRecord[] }>(
        `/organizations/current/attendance?employeeId=${employeeId}&dateFrom=${from}&dateTo=${to}`,
      ),
      apiRequest<{ assignments: CompanyAssignment[] }>(
        `/organizations/current/employees/${employeeId}/assignments`,
      ),
    ])
      .then(([attendance, moves]) => {
        setRecords(attendance.data.records);
        setAssignments(moves.data.assignments);
      })
      .catch((caught) => toast('error', errorMessage(caught)))
      .finally(() => setLoading(false));
  }, [month, employeeId, refreshKey, toast]);

  const days = useMemo(
    () => eachDayOfInterval({
      start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
    }),
    [month],
  );

  const recordByDate = useMemo(
    () => new Map(records.map((record) => [record.date, record])),
    [records],
  );
  const employee = employees.find((item) => item.id === employeeId);
  const companyName = (id: string | null) => {
    if (!id) return 'Organization';
    return companies.find((company) => company.id === id)?.name ?? 'Unknown';
  };
  const companyForDate = (date: string): string | null => {
    const matches = assignments
      .filter((item) => item.effectiveFrom <= date && (!item.effectiveTo || item.effectiveTo >= date))
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
    return matches[0]?.companyId ?? employee?.companyId ?? null;
  };

  const selectedRecord = selectedDate ? recordByDate.get(selectedDate) : undefined;
  const selectedCompany = selectedDate ? companyForDate(selectedDate) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Employee" htmlFor="calendar-employee">
            <Select id="calendar-employee" value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} className="min-w-[200px]">
              {employees.map((item) => (
                <option key={item.id} value={item.id}>{item.fullName} · {item.employeeCode}</option>
              ))}
            </Select>
          </Field>
          <Field label="Month">
            <div className="flex items-center gap-1">
              <Button variant="secondary" size="sm" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month" icon={<ChevronLeft className="h-4 w-4" />} />
              <span className="min-w-[140px] text-center text-sm font-semibold text-slate-800">{format(month, 'MMMM yyyy')}</span>
              <Button variant="secondary" size="sm" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month" icon={<ChevronRight className="h-4 w-4" />} />
            </div>
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Present</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Half day</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Absent</span>
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading ? <Spinner label="Loading calendar…" /> : (
          <>
            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
              {WEEKDAYS.map((day) => <div key={day} className="px-2 py-2.5">{day}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day) => {
                const date = format(day, 'yyyy-MM-dd');
                const record = recordByDate.get(date);
                const inMonth = isSameMonth(day, month);
                const active = selectedDate === date;
                const company = companyName(companyForDate(date));
                const dot = record
                  ? record.status === 'PRESENT' ? 'bg-emerald-500'
                    : record.status === 'HALF_DAY' ? 'bg-amber-500'
                      : record.status === 'ABSENT' ? 'bg-rose-500' : 'bg-sky-500'
                  : 'bg-slate-200';
                return (
                  <button
                    key={date}
                    onClick={() => setSelectedDate(date)}
                    className={cn(
                      'min-h-[86px] border-b border-r border-slate-100 p-2 text-left transition hover:bg-brand-50/40',
                      !inMonth && 'bg-slate-50/60 text-slate-300',
                      active && 'bg-brand-50 ring-2 ring-inset ring-brand-300',
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className={cn('text-sm font-semibold', isToday(day) ? 'text-brand-700' : 'text-slate-700')}>{format(day, 'd')}</span>
                      {record && <span className={cn('h-2.5 w-2.5 rounded-full', dot)} title={record.status} />}
                    </div>
                    <p className="mt-1 truncate text-[11px] text-slate-500">{inMonth ? company : ''}</p>
                    {record && <p className="truncate text-[10px] text-slate-400">{record.checkIn ?? '—'}–{record.checkOut ?? '—'}</p>}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {selectedDate && (
        <Card className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <CalendarDays className="h-4 w-4 text-brand-600" />
                {format(new Date(`${selectedDate}T00:00:00`), 'EEEE, d MMMM yyyy')}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <Badge tone={selectedRecord ? 'success' : 'neutral'}>
                  {selectedRecord ? selectedRecord.status.replaceAll('_', ' ').toLowerCase() : 'No attendance marked'}
                </Badge>
                <span>Company: <strong>{companyName(selectedCompany)}</strong></span>
                {selectedRecord && <span>Hours: <strong>{selectedRecord.hours}</strong></span>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => onMarkAttendance(employeeId, selectedDate)}>Mark attendance</Button>
              <Button size="sm" onClick={() => onAssignCompany(employeeId, selectedDate)}>Move company this day</Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
