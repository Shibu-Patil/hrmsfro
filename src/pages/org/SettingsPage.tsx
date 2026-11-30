import { useEffect, useState, type FormEvent } from 'react';
import { Building2, Save } from 'lucide-react';
import { AppShell, SidebarHint } from '../../components/Layout';
import { Button, Card, CardHeader, Field, Input, Spinner, useToast } from '../../components/ui';
import { apiRequest, errorMessage } from '../../api/client';
import type { Organization } from '../../types';

export function SettingsPage() {
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [form, setForm] = useState({ name: '', legalName: '', email: '', phone: '', city: '', country: '' });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    apiRequest<{ organization: Organization }>('/organizations/current')
      .then(({ data }) => {
        setOrganization(data.organization);
        setForm({
          name: data.organization.name,
          legalName: data.organization.legalName ?? '',
          email: data.organization.email,
          phone: data.organization.phone ?? '',
          city: data.organization.address?.city ?? '',
          country: data.organization.address?.country ?? '',
        });
      })
      .catch((caught) => toast('error', errorMessage(caught)));
  }, [toast]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/organizations/current', {
        method: 'PATCH',
        body: {
          name: form.name,
          legalName: form.legalName || undefined,
          phone: form.phone,
          address: { city: form.city, country: form.country },
        },
      });
      toast('success', 'Organization profile updated');
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell variant="organization" title="Organization settings" subtitle="Identity, contact details and defaults">
      {!organization ? <Spinner /> : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader title="Organization profile" description="Changes are recorded in the audit log" />
              <form onSubmit={save} className="space-y-5 p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Organization name" htmlFor="org-name" required>
                    <Input id="org-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </Field>
                  <Field label="Legal name" htmlFor="org-legal">
                    <Input id="org-legal" value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Organization email" htmlFor="org-email">
                    <Input id="org-email" value={form.email} disabled className="bg-slate-50" />
                  </Field>
                  <Field label="Contact number" htmlFor="org-phone">
                    <Input id="org-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="City" htmlFor="org-city"><Input id="org-city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
                  <Field label="Country" htmlFor="org-country"><Input id="org-country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></Field>
                </div>
                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <Button type="submit" loading={saving} icon={<Save className="h-4 w-4" />}>Save changes</Button>
                </div>
              </form>
            </Card>
          </div>
          <div className="space-y-6">
            <SidebarHint
              icon={<Building2 className="h-5 w-5" />}
              title="Tenant context is never trusted from the client"
              text="Every request resolves organization scope from the authenticated identity. Organization codes are identifiers, not access credentials."
            />
            <Card className="p-5">
              <p className="text-sm font-semibold text-slate-800">Identifiers</p>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="text-xs text-slate-500">Organization code</dt><dd className="font-mono text-slate-800">{organization.code}</dd></div>
                <div><dt className="text-xs text-slate-500">Status</dt><dd className="text-slate-800">{organization.status}</dd></div>
                <div><dt className="text-xs text-slate-500">Approved at</dt><dd className="text-slate-800">{organization.approvedAt ? new Date(organization.approvedAt).toLocaleString() : '—'}</dd></div>
                <div><dt className="text-xs text-slate-500">Created at</dt><dd className="text-slate-800">{new Date(organization.createdAt).toLocaleString()}</dd></div>
              </dl>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
