import { useCallback, useEffect, useState } from 'react';
import { Calculator, Plus, RefreshCw, Settings2, Trash2 } from 'lucide-react';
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
  useToast,
} from '../../components/ui';
import { apiRequest, errorMessage } from '../../api/client';
import type { Company, Employee, EmployeeSalary, PayrollPreview, PayrollSettings } from '../../types';

type Tab = 'settings' | 'salaries' | 'preview';

interface ComponentDraft {
  code: string;
  label: string;
  type: 'EARNING' | 'DEDUCTION';
  calculation: 'FIXED' | 'PERCENTAGE' | 'FORMULA';
  value: string;
  base: string;
  effectiveFrom: string;
  statutory: boolean;
}

interface SlabDraft {
  from: string;
  to: string;
  amount: string;
}

interface StatutoryDraft {
  key: string;
  enabled: boolean;
  mode: 'PERCENTAGE' | 'SLABS';
  percentage: string;
  baseComponent: string;
  ceiling: string;
  slabs: SlabDraft[];
}

interface AmountDraft {
  code: string;
  amount: string;
}

const defaultComponents = (): ComponentDraft[] => [
  { code: 'basic', label: 'Basic', type: 'EARNING', calculation: 'FIXED', value: '0', base: '', effectiveFrom: '', statutory: false },
  { code: 'hra', label: 'House Rent Allowance', type: 'EARNING', calculation: 'PERCENTAGE', value: '20', base: 'basic', effectiveFrom: '', statutory: false },
  { code: 'special', label: 'Special Allowance', type: 'EARNING', calculation: 'FORMULA', value: 'basic * 0.1', base: '', effectiveFrom: '', statutory: false },
];

const defaultStatutory = (): StatutoryDraft[] => [
  { key: 'pf', enabled: true, mode: 'PERCENTAGE', percentage: '12', baseComponent: 'basic', ceiling: '1800', slabs: [] },
];

const defaultAmounts = (): AmountDraft[] => [{ code: 'basic', amount: '10000' }];

const emptySettingsForm = () => ({
  companyId: '',
  effectiveFrom: new Date().toISOString().slice(0, 10),
  payFrequency: 'MONTHLY',
  cutoffDays: '1,20',
  currency: 'INR',
  workingDaysPerMonth: '26',
  prorateByAttendance: true,
});

export function PayrollPage() {
  const [tab, setTab] = useState<Tab>('settings');
  const [settings, setSettings] = useState<PayrollSettings[] | null>(null);
  const [salaries, setSalaries] = useState<EmployeeSalary[] | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [preview, setPreview] = useState<PayrollPreview | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showAllVersions, setShowAllVersions] = useState(false);
  const [salaryOpen, setSalaryOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [settingsForm, setSettingsForm] = useState(emptySettingsForm);
  const [componentDrafts, setComponentDrafts] = useState<ComponentDraft[]>(defaultComponents);
  const [statutoryDrafts, setStatutoryDrafts] = useState<StatutoryDraft[]>(defaultStatutory);
  const [salaryForm, setSalaryForm] = useState({ employeeId: '', effectiveFrom: new Date().toISOString().slice(0, 10), currency: 'INR' });
  const [amountDrafts, setAmountDrafts] = useState<AmountDraft[]>(defaultAmounts);
  const [previewForm, setPreviewForm] = useState({ companyId: '', employeeId: '', anchorDate: new Date().toISOString().slice(0, 10), periodStart: '', periodEnd: '' });
  const toast = useToast();

  const loadSettings = useCallback(() => {
    apiRequest<{ settings: PayrollSettings[] }>('/organizations/current/payroll/settings')
      .then(({ data }) => setSettings(data.settings))
      .catch((caught) => { toast('error', errorMessage(caught)); setSettings([]); });
  }, [toast]);
  const loadSalaries = useCallback(() => {
    apiRequest<{ salaries: EmployeeSalary[] }>('/organizations/current/payroll/salaries')
      .then(({ data }) => setSalaries(data.salaries))
      .catch((caught) => { toast('error', errorMessage(caught)); setSalaries([]); });
  }, [toast]);

  useEffect(() => {
    loadSettings();
    loadSalaries();
    apiRequest<{ employees: Employee[] }>('/organizations/current/employees').then(({ data }) => setEmployees(data.employees)).catch(() => undefined);
    apiRequest<{ companies: Company[] }>('/organizations/current/companies').then(({ data }) => setCompanies(data.companies)).catch(() => undefined);
  }, [loadSettings, loadSalaries]);

  const companyName = (id: string | null) => (id ? companies.find((company) => company.id === id)?.name ?? 'Unknown' : 'Organization default');

  const currentSettingIds = new Set(
    (settings ?? [])
      .slice()
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || b.version - a.version)
      .reduce<PayrollSettings[]>((list, item) => {
        const scope = item.companyId ?? '__organization__';
        if (!list.some((existing) => (existing.companyId ?? '__organization__') === scope)) list.push(item);
        return list;
      }, [])
      .map((item) => item.id),
  );
  const visibleSettings = settings
    ? (showAllVersions
        ? settings
        : settings.filter((item) => currentSettingIds.has(item.id)))
    : null;

  function openSettingsEditor(item?: PayrollSettings) {
    if (item) {
      setSettingsForm({
        companyId: item.companyId ?? '',
        effectiveFrom: item.effectiveFrom,
        payFrequency: item.payFrequency,
        cutoffDays: item.cutoffDays.join(','),
        currency: item.currency,
        workingDaysPerMonth: String(item.workingDaysPerMonth),
        prorateByAttendance: item.prorateByAttendance,
      });
      setComponentDrafts(item.components.map((c) => ({
        code: c.code, label: c.label, type: c.type, calculation: c.calculation,
        value: String(c.value), base: c.base ?? '', effectiveFrom: c.effectiveFrom ?? '', statutory: Boolean(c.statutory),
      })));
      setStatutoryDrafts(Object.entries(item.statutory).map(([key, rule]) => ({
        key,
        enabled: rule.enabled,
        mode: rule.slabs ? 'SLABS' : 'PERCENTAGE',
        percentage: String(rule.percentage ?? 0),
        baseComponent: rule.baseComponent ?? 'basic',
        ceiling: String(rule.ceiling ?? ''),
        slabs: (rule.slabs ?? []).map((slab) => ({ from: String(slab.from), to: slab.to === null ? '' : String(slab.to), amount: String(slab.amount) })),
      })));
    } else {
      setSettingsForm(emptySettingsForm());
      setComponentDrafts(defaultComponents());
      setStatutoryDrafts(defaultStatutory());
    }
    setSettingsOpen(true);
  }

  function updateComponent(index: number, patch: Partial<ComponentDraft>) {
    setComponentDrafts((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }
  function updateStatutory(index: number, patch: Partial<StatutoryDraft>) {
    setStatutoryDrafts((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }
  function updateSlab(ruleIndex: number, slabIndex: number, patch: Partial<SlabDraft>) {
    setStatutoryDrafts((current) => current.map((rule, i) => i === ruleIndex
      ? { ...rule, slabs: rule.slabs.map((slab, j) => (j === slabIndex ? { ...slab, ...patch } : slab)) }
      : rule));
  }

  async function saveSettings() {
    setBusy(true);
    try {
      const cutoffDays = settingsForm.cutoffDays.split(',').map((part) => Number(part.trim())).filter((value) => Number.isFinite(value));
      const components = componentDrafts
        .filter((c) => c.code.trim())
        .map((c) => ({
          code: c.code.trim(),
          label: c.label.trim() || c.code.trim(),
          type: c.type,
          calculation: c.calculation,
          value: c.calculation === 'FORMULA' ? c.value.trim() : Number(c.value || 0),
          ...(c.base.trim() ? { base: c.base.trim() } : {}),
          ...(c.effectiveFrom ? { effectiveFrom: c.effectiveFrom } : {}),
          ...(c.statutory ? { statutory: true } : {}),
        }));
      const statutory: Record<string, unknown> = {};
      for (const rule of statutoryDrafts) {
        if (!rule.key.trim()) continue;
        if (rule.mode === 'SLABS') {
          statutory[rule.key.trim()] = {
            enabled: rule.enabled,
            slabs: rule.slabs.filter((slab) => slab.from !== '').map((slab) => ({
              from: Number(slab.from),
              to: slab.to === '' ? null : Number(slab.to),
              amount: Number(slab.amount || 0),
            })),
          };
        } else {
          statutory[rule.key.trim()] = {
            enabled: rule.enabled,
            percentage: Number(rule.percentage || 0),
            baseComponent: rule.baseComponent.trim() || 'basic',
            ...(rule.ceiling.trim() ? { ceiling: Number(rule.ceiling) } : {}),
          };
        }
      }
      await apiRequest('/organizations/current/payroll/settings', {
        method: 'POST',
        body: {
          companyId: settingsForm.companyId || null,
          effectiveFrom: settingsForm.effectiveFrom,
          payFrequency: settingsForm.payFrequency,
          cutoffDays,
          currency: settingsForm.currency,
          workingDaysPerMonth: Number(settingsForm.workingDaysPerMonth),
          prorateByAttendance: settingsForm.prorateByAttendance,
          components,
          statutory,
        },
      });
      toast('success', 'Payroll settings saved and versioned');
      setSettingsOpen(false);
      loadSettings();
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function saveSalary() {
    setBusy(true);
    try {
      const amounts: Record<string, number> = {};
      for (const row of amountDrafts) {
        if (row.code.trim() && row.amount.trim()) amounts[row.code.trim()] = Number(row.amount);
      }
      await apiRequest('/organizations/current/payroll/salaries', {
        method: 'POST',
        body: {
          employeeId: salaryForm.employeeId,
          amounts,
          effectiveFrom: salaryForm.effectiveFrom,
          ...(salaryForm.currency.trim() ? { currency: salaryForm.currency.trim() } : {}),
        },
      });
      toast('success', 'Salary assignment saved');
      setSalaryOpen(false);
      loadSalaries();
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function generatePreview() {
    setBusy(true);
    try {
      const body: Record<string, unknown> = { companyId: previewForm.companyId || null, anchorDate: previewForm.anchorDate };
      if (previewForm.employeeId) body.employeeId = previewForm.employeeId;
      if (previewForm.periodStart && previewForm.periodEnd) {
        body.periodStart = previewForm.periodStart;
        body.periodEnd = previewForm.periodEnd;
      }
      const { data } = await apiRequest<PayrollPreview>('/organizations/current/payroll/preview', { method: 'POST', body });
      setPreview(data);
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell variant="organization" title="Payroll" subtitle="Configurable periods, components and statutory rules">
      <div className="space-y-6">
        <SidebarHint
          icon={<Settings2 className="h-5 w-5" />}
          title="Nothing about payroll is hardcoded"
          text="Pay frequency, cutoff days, currency, salary components, formulas and statutory rules are settings entered through forms. Company settings inherit organization defaults and can be overridden with effective dates."
        />
        <Card>
          <CardHeader
            title="Payroll workspace"
            description="Settings → salaries → preview"
            action={
              <div className="flex items-center gap-2 rounded-lg bg-slate-100 p-1">
                {([['settings', 'Settings'], ['salaries', 'Salaries'], ['preview', 'Preview']] as const).map(([key, label]) => (
                  <button key={key} onClick={() => setTab(key)} className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
                    {label}
                  </button>
                ))}
              </div>
            }
          />

          {tab === 'settings' && (
            <>
              <div className="flex flex-wrap justify-end gap-2 border-b border-slate-100 px-5 py-4">
                <Button variant="secondary" onClick={() => { loadSettings(); loadSalaries(); }} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
                <Button variant="secondary" onClick={() => setShowAllVersions((current) => !current)}>
                  {showAllVersions ? 'Show current only' : 'Show all versions'}
                </Button>
                <Button onClick={() => openSettingsEditor()} icon={<Plus className="h-4 w-4" />}>New settings version</Button>
              </div>
              {!visibleSettings ? <Spinner /> : visibleSettings.length === 0 ? (
                <EmptyState title="No payroll settings" description="Add organization defaults, then override per company where needed." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[880px] text-left text-sm">
                    <thead><tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="px-5 py-3">Scope</th><th className="px-5 py-3">Frequency</th><th className="px-5 py-3">Cutoffs</th>
                      <th className="px-5 py-3">Currency</th><th className="px-5 py-3">Components</th><th className="px-5 py-3">Effective</th><th className="px-5 py-3">Version</th><th className="px-5 py-3" />
                    </tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleSettings.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3.5 font-medium text-slate-800">
                            {companyName(item.companyId)}
                            {currentSettingIds.has(item.id)
                              ? <Badge tone="success" className="ml-2">Current</Badge>
                              : <Badge tone="neutral" className="ml-2">Older</Badge>}
                          </td>
                          <td className="px-5 py-3.5"><Badge tone="brand">{item.payFrequency}</Badge></td>
                          <td className="px-5 py-3.5 font-mono text-xs text-slate-600">{item.cutoffDays.length ? item.cutoffDays.join('–') : 'full period'}</td>
                          <td className="px-5 py-3.5">{item.currency}</td>
                          <td className="px-5 py-3.5 text-xs text-slate-600">{item.components.map((c) => c.code).join(', ')}</td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">{item.effectiveFrom}</td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">v{item.version}</td>
                          <td className="px-5 py-3.5 text-right"><Button variant="ghost" size="sm" onClick={() => openSettingsEditor(item)}>Edit</Button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {tab === 'salaries' && (
            <>
              <div className="flex justify-end border-b border-slate-100 px-5 py-4">
                <Button onClick={() => { setAmountDrafts(defaultAmounts()); setSalaryForm({ employeeId: '', effectiveFrom: new Date().toISOString().slice(0, 10), currency: 'INR' }); setSalaryOpen(true); }} icon={<Plus className="h-4 w-4" />}>Assign salary</Button>
              </div>
              {!salaries ? <Spinner /> : salaries.length === 0 ? (
                <EmptyState title="No salaries assigned" description="Add component amounts for an employee with an effective date." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead><tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="px-5 py-3">Employee</th><th className="px-5 py-3">Amounts</th><th className="px-5 py-3">Currency</th><th className="px-5 py-3">From</th><th className="px-5 py-3">To</th>
                    </tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {salaries.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3.5 font-medium text-slate-800">{employees.find((e) => e.id === item.employeeId)?.fullName ?? item.employeeId}</td>
                          <td className="px-5 py-3.5 text-xs text-slate-600">
                            {Object.entries(item.amounts).map(([code, amount]) => (
                              <span key={code} className="mr-2 inline-flex rounded bg-slate-100 px-2 py-1 font-medium text-slate-700">{code}: {amount}</span>
                            ))}
                          </td>
                          <td className="px-5 py-3.5">{item.currency ?? 'from settings'}</td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">{item.effectiveFrom}</td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">{item.effectiveTo ?? 'ongoing'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {tab === 'preview' && (
            <div className="space-y-5 p-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Field label="Company"><Select value={previewForm.companyId} onChange={(e) => setPreviewForm({ ...previewForm, companyId: e.target.value })}>
                  <option value="">All companies</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select></Field>
                <Field label="Employee"><Select value={previewForm.employeeId} onChange={(e) => setPreviewForm({ ...previewForm, employeeId: e.target.value })}>
                  <option value="">All employees</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
                </Select></Field>
                <Field label="Anchor date"><Input type="date" value={previewForm.anchorDate} onChange={(e) => setPreviewForm({ ...previewForm, anchorDate: e.target.value })} /></Field>
                <Field label="Period from"><Input type="date" value={previewForm.periodStart} onChange={(e) => setPreviewForm({ ...previewForm, periodStart: e.target.value })} /></Field>
                <Field label="Period to"><Input type="date" value={previewForm.periodEnd} onChange={(e) => setPreviewForm({ ...previewForm, periodEnd: e.target.value })} /></Field>
              </div>
              <Button onClick={generatePreview} loading={busy} icon={<Calculator className="h-4 w-4" />}>Generate preview</Button>

              {preview && (
                <div className="space-y-3">
                  <p className="text-sm text-slate-500">
                    Period <strong>{preview.period.start} → {preview.period.end}</strong> · frequency <strong>{preview.frequency}</strong>
                    {preview.cutoffDays.length > 0 && <> · cutoffs <strong>{preview.cutoffDays.join('–')}</strong></>}
                  </p>
                  {preview.rows.length === 0 ? <EmptyState title="No employees in this scope" /> : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full min-w-[900px] text-left text-sm">
                        <thead><tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <th className="px-4 py-3">Employee</th><th className="px-4 py-3">Company days</th><th className="px-4 py-3">Earnings</th>
                          <th className="px-4 py-3">Deductions</th><th className="px-4 py-3">Net</th><th className="px-4 py-3">Source</th>
                        </tr></thead>
                        <tbody className="divide-y divide-slate-100">
                          {preview.rows.map((row) => (
                            <tr key={row.employeeId} className="hover:bg-slate-50/60">
                              <td className="px-4 py-3"><p className="font-semibold text-slate-800">{row.employeeName}</p><p className="font-mono text-xs text-slate-500">{row.employeeCode}</p></td>
                              <td className="px-4 py-3 text-xs text-slate-600">
                                {Object.entries(row.companyDays).map(([companyId, days]) => <span key={companyId} className="mr-2">{companyName(companyId)}: <strong>{days}</strong></span>)}
                                <span className="mt-1 block">Paid days: <strong>{row.paidDays}</strong> · factor <strong>{row.prorationFactor}</strong></span>
                              </td>
                              <td className="px-4 py-3"><p className="font-semibold text-emerald-700">{row.currency} {row.grossEarnings}</p><p className="text-xs text-slate-500">{row.earnings.map((item) => `${item.code} ${item.amount}`).join(' · ')}</p></td>
                              <td className="px-4 py-3"><p className="font-semibold text-rose-700">{row.currency} {row.totalDeductions}</p><p className="text-xs text-slate-500">{row.deductions.map((item) => `${item.code} ${item.amount}`).join(' · ')}</p></td>
                              <td className="px-4 py-3 font-bold text-slate-900">{row.currency} {row.netPay}</td>
                              <td className="px-4 py-3"><Badge tone="info">{row.settingsSource}</Badge></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Payroll settings" description="Build salary components and statutory rules with forms — no JSON needed.">
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Scope"><Select value={settingsForm.companyId} onChange={(e) => setSettingsForm({ ...settingsForm, companyId: e.target.value })}>
              <option value="">Organization defaults</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select></Field>
            <Field label="Effective from" htmlFor="settings-effective"><Input id="settings-effective" type="date" required value={settingsForm.effectiveFrom} onChange={(e) => setSettingsForm({ ...settingsForm, effectiveFrom: e.target.value })} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Pay frequency"><Select value={settingsForm.payFrequency} onChange={(e) => setSettingsForm({ ...settingsForm, payFrequency: e.target.value })}>
              <option value="MONTHLY">Monthly</option><option value="FORTNIGHTLY">Fortnightly</option><option value="WEEKLY">Weekly</option><option value="CUSTOM">Custom</option>
            </Select></Field>
            <Field label="Cutoff days" hint="Comma separated, e.g. 1,20 or 1,15,25"><Input value={settingsForm.cutoffDays} onChange={(e) => setSettingsForm({ ...settingsForm, cutoffDays: e.target.value })} placeholder="1,20" /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Currency"><Input placeholder="INR" value={settingsForm.currency} onChange={(e) => setSettingsForm({ ...settingsForm, currency: e.target.value })} /></Field>
            <Field label="Working days / month"><Input type="number" min={1} max={31} value={settingsForm.workingDaysPerMonth} onChange={(e) => setSettingsForm({ ...settingsForm, workingDaysPerMonth: e.target.value })} /></Field>
          </div>
          <label className="flex items-start gap-2 rounded-lg border border-brand-100 bg-brand-50/60 p-3 text-sm text-brand-900">
            <input
              type="checkbox"
              checked={settingsForm.prorateByAttendance}
              onChange={(e) => setSettingsForm({ ...settingsForm, prorateByAttendance: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300"
            />
            <span><strong>Pay by attendance</strong> — divide salary by working days and multiply by paid days present. Uncheck to pay the full period amount.</span>
          </label>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div><p className="text-sm font-semibold text-slate-800">Salary components</p><p className="text-xs text-slate-500">Fixed amounts, percentages of another component, or safe formulas.</p></div>
              <Button variant="secondary" size="sm" onClick={() => setComponentDrafts((current) => [...current, { code: '', label: '', type: 'EARNING', calculation: 'FIXED', value: '0', base: '', effectiveFrom: '', statutory: false }])} icon={<Plus className="h-3.5 w-3.5" />}>Add</Button>
            </div>
            {componentDrafts.length === 0 && <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">No components yet.</p>}
            {componentDrafts.map((component, index) => (
              <div key={index} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Code"><Input value={component.code} onChange={(e) => updateComponent(index, { code: e.target.value })} placeholder="basic" /></Field>
                  <Field label="Label"><Input value={component.label} onChange={(e) => updateComponent(index, { label: e.target.value })} placeholder="Basic" /></Field>
                  <Field label="Type"><Select value={component.type} onChange={(e) => updateComponent(index, { type: e.target.value as ComponentDraft['type'] })}><option value="EARNING">Earning</option><option value="DEDUCTION">Deduction</option></Select></Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Calculation"><Select value={component.calculation} onChange={(e) => updateComponent(index, { calculation: e.target.value as ComponentDraft['calculation'] })}><option value="FIXED">Fixed</option><option value="PERCENTAGE">Percentage</option><option value="FORMULA">Formula</option></Select></Field>
                  <Field label={component.calculation === 'FORMULA' ? 'Formula' : 'Value'}>
                    <Input value={component.value} onChange={(e) => updateComponent(index, { value: e.target.value })} placeholder={component.calculation === 'FORMULA' ? 'basic * 0.1' : '0'} />
                  </Field>
                  <Field label="Base component" hint="Used for percentages"><Input value={component.base} onChange={(e) => updateComponent(index, { base: e.target.value })} placeholder="basic" /></Field>
                </div>
                <div className="flex items-end justify-between gap-3">
                  <Field label="Effective from (optional)"><Input type="date" value={component.effectiveFrom} onChange={(e) => updateComponent(index, { effectiveFrom: e.target.value })} /></Field>
                  <label className="mb-2 flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={component.statutory} onChange={(e) => updateComponent(index, { statutory: e.target.checked })} className="h-4 w-4 rounded border-slate-300" /> Statutory
                  </label>
                  <Button variant="ghost" size="sm" onClick={() => setComponentDrafts((current) => current.filter((_, i) => i !== index))} icon={<Trash2 className="h-3.5 w-3.5" />}>Remove</Button>
                </div>
              </div>
            ))}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div><p className="text-sm font-semibold text-slate-800">Statutory rules</p><p className="text-xs text-slate-500">Percentage of a component with a ceiling, or tax slabs.</p></div>
              <Button variant="secondary" size="sm" onClick={() => setStatutoryDrafts((current) => [...current, { key: '', enabled: true, mode: 'PERCENTAGE', percentage: '0', baseComponent: 'basic', ceiling: '', slabs: [] }])} icon={<Plus className="h-3.5 w-3.5" />}>Add</Button>
            </div>
            {statutoryDrafts.map((rule, index) => (
              <div key={index} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Rule name"><Input value={rule.key} onChange={(e) => updateStatutory(index, { key: e.target.value })} placeholder="pf, esi, pt, tds" /></Field>
                  <Field label="Mode"><Select value={rule.mode} onChange={(e) => updateStatutory(index, { mode: e.target.value as StatutoryDraft['mode'] })}><option value="PERCENTAGE">Percentage</option><option value="SLABS">Slabs</option></Select></Field>
                  <label className="mb-2 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={rule.enabled} onChange={(e) => updateStatutory(index, { enabled: e.target.checked })} className="h-4 w-4 rounded border-slate-300" /> Enabled</label>
                </div>
                {rule.mode === 'PERCENTAGE' ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Percentage"><Input type="number" min={0} max={100} value={rule.percentage} onChange={(e) => updateStatutory(index, { percentage: e.target.value })} /></Field>
                    <Field label="Base component"><Input value={rule.baseComponent} onChange={(e) => updateStatutory(index, { baseComponent: e.target.value })} placeholder="basic" /></Field>
                    <Field label="Ceiling (optional)"><Input type="number" min={0} value={rule.ceiling} onChange={(e) => updateStatutory(index, { ceiling: e.target.value })} placeholder="no limit" /></Field>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {rule.slabs.map((slab, slabIndex) => (
                      <div key={slabIndex} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
                        <Field label="From"><Input type="number" value={slab.from} onChange={(e) => updateSlab(index, slabIndex, { from: e.target.value })} /></Field>
                        <Field label="To"><Input type="number" value={slab.to} onChange={(e) => updateSlab(index, slabIndex, { to: e.target.value })} placeholder="no limit" /></Field>
                        <Field label="Amount"><Input type="number" value={slab.amount} onChange={(e) => updateSlab(index, slabIndex, { amount: e.target.value })} /></Field>
                        <Button variant="ghost" size="sm" onClick={() => updateStatutory(index, { slabs: rule.slabs.filter((_, i) => i !== slabIndex) })} icon={<Trash2 className="h-3.5 w-3.5" />} />
                      </div>
                    ))}
                    <Button variant="secondary" size="sm" onClick={() => updateStatutory(index, { slabs: [...rule.slabs, { from: '', to: '', amount: '' }] })} icon={<Plus className="h-3.5 w-3.5" />}>Add slab</Button>
                  </div>
                )}
                <div className="flex justify-end"><Button variant="ghost" size="sm" onClick={() => setStatutoryDrafts((current) => current.filter((_, i) => i !== index))} icon={<Trash2 className="h-3.5 w-3.5" />}>Remove rule</Button></div>
              </div>
            ))}
          </section>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => setSettingsOpen(false)}>Cancel</Button>
            <Button loading={busy} onClick={saveSettings}>Save settings</Button>
          </div>
        </div>
      </Modal>

      <Modal open={salaryOpen} onClose={() => setSalaryOpen(false)} title="Assign employee salary" description="Enter component amounts with an effective date.">
        <div className="space-y-4">
          <Field label="Employee"><Select value={salaryForm.employeeId} onChange={(e) => setSalaryForm({ ...salaryForm, employeeId: e.target.value })}>
            <option value="">Select employee</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
          </Select></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Effective from" htmlFor="salary-effective"><Input id="salary-effective" type="date" required value={salaryForm.effectiveFrom} onChange={(e) => setSalaryForm({ ...salaryForm, effectiveFrom: e.target.value })} /></Field>
            <Field label="Currency" hint="Leave empty to inherit from payroll settings">
              <Input placeholder="from settings" value={salaryForm.currency} onChange={(e) => setSalaryForm({ ...salaryForm, currency: e.target.value })} />
            </Field>
          </div>
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-800">Component amounts</p>
              <Button variant="secondary" size="sm" onClick={() => setAmountDrafts((current) => [...current, { code: '', amount: '' }])} icon={<Plus className="h-3.5 w-3.5" />}>Add</Button>
            </div>
            {amountDrafts.map((row, index) => (
              <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <Field label="Component code"><Input value={row.code} onChange={(e) => setAmountDrafts((current) => current.map((item, i) => (i === index ? { ...item, code: e.target.value } : item)))} placeholder="basic" /></Field>
                <Field label="Amount"><Input type="number" min={0} value={row.amount} onChange={(e) => setAmountDrafts((current) => current.map((item, i) => (i === index ? { ...item, amount: e.target.value } : item)))} placeholder="0" /></Field>
                <Button variant="ghost" size="sm" onClick={() => setAmountDrafts((current) => current.filter((_, i) => i !== index))} icon={<Trash2 className="h-3.5 w-3.5" />} />
              </div>
            ))}
          </section>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSalaryOpen(false)}>Cancel</Button>
            <Button loading={busy} onClick={saveSalary}>Save salary</Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
