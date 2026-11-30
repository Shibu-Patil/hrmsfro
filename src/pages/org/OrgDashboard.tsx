import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, CircleCheck, FileClock, Users, UserRoundCheck } from 'lucide-react';
import { AppShell, SidebarHint } from '../../components/Layout';
import { Card, CardHeader, EmptyState, Spinner, StatCard, Badge } from '../../components/ui';
import { apiRequest, errorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import type { OrgOverview, Organization } from '../../types';

export function OrgDashboard() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<OrgOverview | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<OrgOverview>('/organizations/current/overview')
      .then(({ data }) => setOverview(data))
      .catch((caught) => setError(errorMessage(caught)));
    apiRequest<{ organization: Organization }>('/organizations/current')
      .then(({ data }) => setOrganization(data.organization))
      .catch(() => undefined);
  }, []);

  return (
    <AppShell
      variant="organization"
      title={`Welcome, ${user?.name?.split(' ')[0] ?? 'there'}`}
      subtitle={organization ? `${organization.name} · ${organization.code}` : 'Organization HRMS'}
    >
      {error && <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {!overview ? <Spinner /> : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-100 bg-gradient-to-r from-brand-50 to-white px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-brand-900">Your HRMS workspace is active</p>
              <p className="mt-0.5 text-xs text-brand-800/80">Configure companies, employees and policies using the same standard engine.</p>
            </div>
            {organization && <Badge tone="success">{organization.status}</Badge>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Companies" value={overview.companies.total} icon={<Building2 className="h-5 w-5" />} hint="Under this organization" />
            <StatCard label="Employees" value={overview.employees.total} icon={<Users className="h-5 w-5" />} hint={`${overview.employees.active} active`} />
            <StatCard label="Active users" value={overview.users} tone="success" icon={<UserRoundCheck className="h-5 w-5" />} hint="With workspace access" />
            <StatCard label="Inactive records" value={overview.employees.inactive} tone="warning" icon={<FileClock className="h-5 w-5" />} hint="Preserved historically" />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Department distribution"
                description="Active employees by department"
                action={<Link to="/app/employees" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">View employees <ArrowRight className="h-4 w-4" /></Link>}
              />
              {overview.departmentDistribution.length === 0 ? (
                <EmptyState title="No employees yet" description="Add your first employee to see workforce distribution." />
              ) : (
                <div className="space-y-4 px-5 py-5">
                  {overview.departmentDistribution.map((row) => {
                    const max = Math.max(...overview.departmentDistribution.map((item) => item.count), 1);
                    return (
                      <div key={row.department}>
                        <div className="mb-1.5 flex justify-between text-sm">
                          <span className="font-medium text-slate-700">{row.department}</span>
                          <span className="text-slate-500">{row.count}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-brand-500" style={{ width: `${(row.count / max) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <div className="space-y-6">
              <SidebarHint
                icon={<CircleCheck className="h-5 w-5" />}
                title="Configured, not coded"
                text="Organization defaults are inherited by every company. Add a company override only where a policy differs."
              />
              <Card className="p-5">
                <p className="text-sm font-semibold text-slate-800">Quick setup</p>
                <div className="mt-4 space-y-2">
                  {[
                    { to: '/app/companies', label: 'Create a company' },
                    { to: '/app/employees', label: 'Add employees' },
                    { to: '/app/attendance', label: 'Record attendance' },
                    { to: '/app/configuration', label: 'Review effective policies' },
                  ].map((item) => (
                    <Link key={item.to} to={item.to} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700 hover:border-brand-200 hover:bg-brand-50/40">
                      {item.label} <ArrowRight className="h-4 w-4 text-slate-400" />
                    </Link>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
