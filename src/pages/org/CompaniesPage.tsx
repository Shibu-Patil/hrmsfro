import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Building2, Plus } from 'lucide-react';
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
  Spinner,
  statusTone,
  useToast,
} from '../../components/ui';
import { apiRequest, errorMessage } from '../../api/client';
import type { Company } from '../../types';

export function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const load = useCallback(() => {
    apiRequest<{ companies: Company[] }>('/organizations/current/companies')
      .then(({ data }) => setCompanies(data.companies))
      .catch((caught) => {
        toast('error', errorMessage(caught));
        setCompanies([]);
      });
  }, [toast]);

  useEffect(load, [load]);

  async function create(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/organizations/current/companies', {
        method: 'POST',
        body: { name, code },
      });
      toast('success', 'Company created');
      setOpen(false);
      setName('');
      setCode('');
      load();
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(company: Company) {
    const next = company.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiRequest(`/organizations/current/companies/${company.id}`, {
        method: 'PATCH',
        body: { status: next },
      });
      toast('success', `Company ${next === 'ACTIVE' ? 'activated' : 'deactivated'}`);
      load();
    } catch (caught) {
      toast('error', errorMessage(caught));
    }
  }

  return (
    <AppShell variant="organization" title="Companies" subtitle="Manage independent company units and their settings">
      <div className="space-y-6">
        <SidebarHint
          icon={<Building2 className="h-5 w-5" />}
          title="Company creation is optional"
          text="A single-company organization can add employees directly. Create companies only when you need independent policies, reporting or billing."
        />
        <Card>
          <CardHeader
            title="Company registry"
            description={`${companies?.length ?? 0} companies`}
            action={<Button onClick={() => setOpen(true)} icon={<Plus className="h-4 w-4" />}>New company</Button>}
          />
          {!companies ? <Spinner /> : companies.length === 0 ? (
            <EmptyState
              title="No companies configured"
              description="This organization currently operates as a single entity."
              action={<Button onClick={() => setOpen(true)} icon={<Plus className="h-4 w-4" />}>Create first company</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3">Company</th>
                    <th className="px-5 py-3">Code</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Created</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companies.map((company) => (
                    <tr key={company.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-semibold text-slate-800">{company.name}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600">{company.code}</td>
                      <td className="px-5 py-3.5"><Badge tone={statusTone(company.status)}>{company.status}</Badge></td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">{new Date(company.createdAt).toLocaleDateString()}</td>
                      <td className="px-5 py-3.5 text-right">
                        <Button variant="ghost" size="sm" onClick={() => toggleStatus(company)}>
                          {company.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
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

      <Modal open={open} onClose={() => setOpen(false)} title="Create company" description="Companies inherit organization defaults and can override them later.">
        <form onSubmit={create} className="space-y-4">
          <Field label="Company name" htmlFor="company-name" required>
            <Input id="company-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="ABC Technologies Pvt Ltd" />
          </Field>
          <Field label="Company code" htmlFor="company-code" required hint="Unique within the organization (letters, numbers and hyphens)">
            <Input id="company-code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC-TECH" className="uppercase" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create company</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
