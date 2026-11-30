import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CircleCheck, Clock3, ShieldAlert, Users, ArrowRight } from 'lucide-react';
import { AppShell, SidebarHint } from '../../components/Layout';
import { Badge, Card, CardHeader, EmptyState, Spinner, StatCard, formatDate, statusTone } from '../../components/ui';
import { apiRequest, errorMessage } from '../../api/client';
import type { PlatformOverview } from '../../types';

export function PlatformDashboard() {
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<PlatformOverview>('/platform/overview')
      .then(({ data }) => setData(data))
      .catch((caught) => setError(errorMessage(caught)));
  }, []);

  return (
    <AppShell
      variant="platform"
      title="Platform overview"
      subtitle="Global visibility across every organization"
    >
      {error && <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {!data ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Organizations" value={data.organizations.total} icon={<Building2 className="h-5 w-5" />} hint="Registered on the platform" />
            <StatCard label="Pending review" value={data.organizations.pending} tone="warning" icon={<Clock3 className="h-5 w-5" />} hint="Awaiting your approval" />
            <StatCard label="Active" value={data.organizations.active} tone="success" icon={<CircleCheck className="h-5 w-5" />} hint="Operational HRMS tenants" />
            <StatCard label="Suspended" value={data.organizations.suspended} tone="danger" icon={<ShieldAlert className="h-5 w-5" />} hint="Access temporarily paused" />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Recent registrations"
                description="Review and approve new organizations"
                action={
                  <Link to="/platform/organizations" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                    View all <ArrowRight className="h-4 w-4" />
                  </Link>
                }
              />
              {data.recentOrganizations.length === 0 ? (
                <EmptyState title="No registrations yet" description="New organization requests will appear here." />
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recentOrganizations.map((org) => (
                    <Link
                      key={org.id}
                      to={`/platform/organizations?focus=${org.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{org.name}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{org.adminEmail} · {org.code}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <Badge tone={statusTone(org.status)}>{org.status}</Badge>
                        <span className="hidden text-xs text-slate-400 sm:block">{formatDate(org.createdAt)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <div className="space-y-6">
              <SidebarHint
                icon={<ShieldAlert className="h-5 w-5" />}
                title="Privileged access is audited"
                text="Every organization data access by the Super Admin is recorded in the append-only audit log."
              />
              <Card className="p-5">
                <p className="text-sm font-semibold text-slate-800">Platform totals</p>
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-slate-500"><Users className="h-4 w-4" /> Organization users</span>
                    <span className="font-semibold text-slate-800">{data.totals.users}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-slate-500"><Building2 className="h-4 w-4" /> Employee records</span>
                    <span className="font-semibold text-slate-800">{data.totals.employees}</span>
                  </div>
                </div>
                <Link to="/platform/audit" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                  Open audit log <ArrowRight className="h-4 w-4" />
                </Link>
              </Card>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
