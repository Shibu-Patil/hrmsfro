import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Eye, RefreshCw, RotateCcw, Search, ShieldOff, XCircle } from 'lucide-react';
import { AppShell } from '../../components/Layout';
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
  Textarea,
  formatDate,
  statusTone,
  useToast,
} from '../../components/ui';
import { apiRequest, errorMessage } from '../../api/client';
import type { Organization } from '../../types';

interface ActionResult {
  organization?: Organization;
  previewLink?: string;
  message?: string;
}

const tabs = ['ALL', 'PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED'] as const;

export function OrganizationsPage() {
  const [params, setParams] = useSearchParams();
  const [organizations, setOrganizations] = useState<Organization[] | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<(typeof tabs)[number]>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(params.get('focus'));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');
  const [previewLink, setPreviewLink] = useState<string | undefined>();
  const toast = useToast();

  const load = useCallback(() => {
    setOrganizations(null);
    const query = new URLSearchParams();
    if (status !== 'ALL') query.set('status', status);
    if (search.trim()) query.set('search', search.trim());
    apiRequest<{ organizations: Organization[] }>(`/platform/organizations?${query.toString()}`)
      .then(({ data }) => setOrganizations(data.organizations))
      .catch((caught) => {
        toast('error', errorMessage(caught));
        setOrganizations([]);
      });
  }, [search, status, toast]);

  useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [load]);

  const selected = organizations?.find((org) => org.id === selectedId) ?? null;

  function openOrganization(id: string) {
    setSelectedId(id);
    setReason('');
    setPreviewLink(undefined);
    setParams({ focus: id });
  }

  function closeOrganization() {
    setSelectedId(null);
    setParams({});
  }

  async function act(action: 'approve' | 'reject' | 'suspend' | 'reactivate' | 'resend-invite') {
    if (!selectedId) return;
    if ((action === 'reject' || action === 'suspend') && reason.trim().length < 3) {
      toast('error', 'Please provide a reason (at least 3 characters)');
      return;
    }
    setBusy(action);
    try {
      const { data } = await apiRequest<ActionResult>(`/platform/organizations/${selectedId}/${action}`, {
        method: 'POST',
        body: reason.trim() ? { reason: reason.trim() } : {},
      });
      toast('success', data.message ?? `Organization ${action.replace('-', ' ')}ed successfully`);
      setPreviewLink(data.previewLink);
      setSelectedId(null);
      setParams({});
      load();
    } catch (caught) {
      toast('error', errorMessage(caught));
    } finally {
      setBusy('');
    }
  }

  return (
    <AppShell variant="platform" title="Organizations" subtitle="Review registrations and manage platform tenants">
      <Card>
        <CardHeader
          title="Organization registry"
          description={`${organizations?.length ?? 0} matching organization${organizations?.length === 1 ? '' : 's'}`}
        />
        <div className="flex flex-wrap gap-3 border-b border-slate-100 px-5 py-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, code or email" className="pl-10" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value as (typeof tabs)[number])} className="w-auto min-w-[160px]">
            {tabs.map((tab) => <option key={tab} value={tab}>{tab === 'ALL' ? 'All statuses' : tab}</option>)}
          </Select>
        </div>

        {!organizations ? (
          <Spinner />
        ) : organizations.length === 0 ? (
          <EmptyState title="No organizations found" description="Try a different search or status filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">Organization</th>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Administrator</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Registered</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {organizations.map((org) => (
                  <tr key={org.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-800">{org.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{org.email}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600">{org.code}</td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-700">{org.adminName}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{org.adminEmail}</p>
                    </td>
                    <td className="px-5 py-3.5"><Badge tone={statusTone(org.status)}>{org.status}</Badge></td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">{formatDate(org.createdAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <Button variant="ghost" size="sm" onClick={() => openOrganization(org.id)} icon={<Eye className="h-4 w-4" />}>
                        Review
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {previewLink && (
        <Card className="mt-5 border-brand-200 bg-brand-50/50 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-brand-900">
            <ExternalLink className="h-4 w-4" /> Setup link
          </p>
          <p className="mt-1 text-xs text-brand-800/80">This single-use link was emailed to the administrator. Open it to set the password.</p>
          <a href={previewLink} className="mt-3 inline-flex max-w-full items-center gap-1.5 break-all rounded-lg bg-white px-3 py-2 font-mono text-xs text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">
            {previewLink} <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          </a>
        </Card>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={closeOrganization}
        title={selected?.name ?? 'Organization'}
        description={selected ? `${selected.code} · ${selected.email}` : undefined}
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4 text-sm">
              <div><p className="text-xs text-slate-500">Status</p><Badge tone={statusTone(selected.status)}>{selected.status}</Badge></div>
              <div><p className="text-xs text-slate-500">Administrator</p><p className="font-medium text-slate-800">{selected.adminName}</p></div>
              <div className="col-span-2"><p className="text-xs text-slate-500">Admin email</p><p className="truncate font-medium text-slate-800">{selected.adminEmail}</p></div>
              {selected.rejectionReason && <div className="col-span-2"><p className="text-xs text-slate-500">Rejection reason</p><p className="text-rose-600">{selected.rejectionReason}</p></div>}
            </div>

            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">Status history</p>
              <div className="space-y-3">
                {selected.statusHistory.map((entry, index) => (
                  <div key={`${entry.changedAt}-${index}`} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                    <div>
                      <p className="text-sm font-medium text-slate-800">{entry.status}</p>
                      <p className="text-xs text-slate-500">{formatDate(entry.changedAt)}{entry.reason ? ` · ${entry.reason}` : ''}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {(selected.status === 'PENDING' || selected.status === 'APPROVED') && (
              <div>
                <Field label="Approval note (optional)">
                  <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Add a note for the audit log" />
                </Field>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="success" loading={busy === 'approve'} onClick={() => act('approve')} icon={<CheckCircle2 className="h-4 w-4" />}>
                    Approve & email invite
                  </Button>
                  <Button variant="danger" loading={busy === 'reject'} onClick={() => act('reject')} icon={<XCircle className="h-4 w-4" />}>
                    Reject
                  </Button>
                </div>
                {selected.status === 'PENDING' && <p className="mt-2 text-xs text-rose-600">Enter a reason above before rejecting.</p>}
              </div>
            )}

            {selected.status === 'ACTIVE' && (
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" loading={busy === 'resend-invite'} onClick={() => act('resend-invite')} icon={<RefreshCw className="h-4 w-4" />}>
                  Resend invite
                </Button>
                <Button variant="danger" loading={busy === 'suspend'} onClick={() => act('suspend')} icon={<ShieldOff className="h-4 w-4" />}>
                  Suspend
                </Button>
                <Field label="Reason for suspension">
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Required for suspend" />
                </Field>
              </div>
            )}

            {selected.status === 'SUSPENDED' && (
              <Button variant="success" loading={busy === 'reactivate'} onClick={() => act('reactivate')} icon={<RotateCcw className="h-4 w-4" />}>
                Reactivate organization
              </Button>
            )}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
