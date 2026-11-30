import { useCallback, useEffect, useState } from 'react';
import { Layers3, Plus, RotateCcw } from 'lucide-react';
import { AppShell, SidebarHint } from '../../components/Layout';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Modal,
  Select,
  Spinner,
  Textarea,
  formatDate,
  formatValue,
  prettyKey,
  useToast,
} from '../../components/ui';
import { apiRequest, errorMessage } from '../../api/client';
import type { Company, EffectiveSetting } from '../../types';

interface HistoryEntry {
  id: string;
  key: string;
  scope: string;
  oldValue: unknown;
  newValue: unknown;
  version: number;
  changedBy: string;
  createdAt: string;
}

export function ConfigurationPage() {
  const [settings, setSettings] = useState<EffectiveSetting[] | null>(null);
  const [defaults, setDefaults] = useState<Record<string, unknown>>({});
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState('');
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [target, setTarget] = useState<EffectiveSetting | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = useCallback(() => {
    setSettings(null);
    const query = companyId ? `?companyId=${companyId}` : '';
    apiRequest<{ settings: EffectiveSetting[] }>(`/organizations/current/configurations${query}`)
      .then(({ data }) => setSettings(data.settings))
      .catch((caught) => {
        toast('error', errorMessage(caught));
        setSettings([]);
      });
  }, [companyId, toast]);

  useEffect(load, [load]);
  useEffect(() => {
    apiRequest<{ companies: Company[] }>('/organizations/current/companies').then(({ data }) => setCompanies(data.companies)).catch(() => undefined);
    apiRequest<{ defaults: Record<string, unknown> }>('/organizations/current/configurations/defaults').then(({ data }) => setDefaults(data.defaults)).catch(() => undefined);
  }, []);

  function openOverride(setting: EffectiveSetting) {
    setTarget(setting);
    setDraftValue(typeof setting.value === 'string' ? setting.value : JSON.stringify(setting.value, null, 2));
  }

  async function saveOverride() {
    if (!target) return;
    setBusy(true);
    let value: unknown = draftValue;
    try {
      value = JSON.parse(draftValue);
    } catch {
      // Plain strings are valid values too.
    }
    try {
      await apiRequest('/organizations/current/configurations/overrides', {
        method: 'POST',
        body: {
          scope: companyId ? 'COMPANY' : 'ORGANIZATION',
          companyId: companyId || null,
          key: target.key,
          value,
        },
      });
      toast('success', `${companyId ? 'Company' : 'Organization'} override saved and versioned`);
      setTarget(null);
      load();
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function openHistory() {
    setHistoryOpen(true);
    setHistory(null);
    try {
      const { data } = await apiRequest<{ history: HistoryEntry[] }>('/organizations/current/configurations/history');
      setHistory(data.history);
    } catch (caught) {
      toast('error', errorMessage(caught));
      setHistory([]);
    }
  }

  return (
    <AppShell variant="organization" title="Configuration" subtitle="Inheritance engine: global → organization → company">
      <div className="space-y-6">
        <SidebarHint
          icon={<Layers3 className="h-5 w-5" />}
          title="One engine, many policies"
          text="Select a company to preview its effective values. Overrides are scoped, versioned and fully reversible through history."
        />
        <Card>
          <CardHeader
            title="Effective configuration"
            description="Values resolved from the most specific applicable scope"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="w-auto min-w-[190px]">
                  <option value="">All companies (organization)</option>
                  {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
                </Select>
                <Button variant="secondary" onClick={openHistory} icon={<RotateCcw className="h-4 w-4" />}>History</Button>
              </div>
            }
          />
          {!settings ? <Spinner /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3">Setting</th>
                    <th className="px-5 py-3">Effective value</th>
                    <th className="px-5 py-3">Global default</th>
                    <th className="px-5 py-3">Source</th>
                    <th className="px-5 py-3">Version</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {settings.map((setting) => (
                    <tr key={setting.key} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-medium text-slate-800">{prettyKey(setting.key)}</td>
                      <td className="px-5 py-3.5"><span className="rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">{formatValue(setting.value)}</span></td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">{formatValue(defaults[setting.key])}</td>
                      <td className="px-5 py-3.5"><Badge tone={setting.source === 'COMPANY' ? 'brand' : setting.source === 'ORGANIZATION' ? 'info' : 'neutral'}>{setting.sourceLabel}</Badge></td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">{setting.version ? `v${setting.version}` : '—'}</td>
                      <td className="px-5 py-3.5 text-right">
                        <Button variant="ghost" size="sm" onClick={() => openOverride(setting)} icon={<Plus className="h-3.5 w-3.5" />}>
                          {setting.overridden ? 'Edit override' : 'Override'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={`Override ${target ? prettyKey(target.key) : ''}`}
        description={`Scope: ${companyId ? 'company-specific' : 'organization default'} · changes are versioned and audited`}
      >
        <div className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <p>Current source: <strong>{target?.sourceLabel}</strong></p>
            <p className="mt-1 break-all">Effective value: <strong>{formatValue(target?.value)}</strong></p>
            {target?.updatedAt && <p className="mt-1">Last changed: {formatDate(target.updatedAt)}</p>}
          </div>
          <Field label="New value" htmlFor="config-new-value" hint="JSON is parsed automatically (arrays, numbers, booleans and objects). Plain text is also accepted.">
            <Textarea id="config-new-value" rows={5} value={draftValue} onChange={(e) => setDraftValue(e.target.value)} className="font-mono text-xs" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button>
            <Button loading={busy} onClick={saveOverride}>Save override</Button>
          </div>
        </div>
      </Modal>

      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Configuration history" description="Append-only record of every override">
        {!history ? <Spinner /> : history.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No overrides have been made yet.</p>
        ) : (
          <div className="max-h-[60vh] space-y-3 overflow-y-auto">
            {history.map((entry) => (
              <div key={entry.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-800">{prettyKey(entry.key)} <span className="text-xs font-normal text-slate-500">· {entry.scope} · v{entry.version}</span></p>
                  <span className="text-xs text-slate-400">{formatDate(entry.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{entry.oldValue === null ? 'No previous value' : `From: ${formatValue(entry.oldValue)}`}</p>
                <p className="text-xs text-slate-700">To: {formatValue(entry.newValue)}</p>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
