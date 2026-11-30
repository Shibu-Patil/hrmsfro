import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Building2,
  ChevronDown,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Settings2,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Badge, cn } from './ui';

type NavItem = { to: string; label: string; icon: ReactNode };

const platformNav: NavItem[] = [
  { to: '/platform', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: '/platform/organizations', label: 'Organizations', icon: <Building2 className="h-4 w-4" /> },
  { to: '/platform/audit', label: 'Audit log', icon: <ScrollText className="h-4 w-4" /> },
];

const orgNav: NavItem[] = [
  { to: '/app', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: '/app/companies', label: 'Companies', icon: <Building2 className="h-4 w-4" /> },
  { to: '/app/employees', label: 'Employees', icon: <Users className="h-4 w-4" /> },
  { to: '/app/attendance', label: 'Attendance', icon: <ClipboardList className="h-4 w-4" /> },
  { to: '/app/payroll', label: 'Payroll', icon: <Wallet className="h-4 w-4" /> },
  { to: '/app/configuration', label: 'Configuration', icon: <Settings2 className="h-4 w-4" /> },
  { to: '/app/settings', label: 'Organization', icon: <FileText className="h-4 w-4" /> },
  { to: '/app/audit', label: 'Audit log', icon: <ScrollText className="h-4 w-4" /> },
];

export function AppShell({
  variant,
  title,
  subtitle,
  children,
}: {
  variant: 'platform' | 'organization';
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const items = variant === 'platform' ? platformNav : orgNav;

  async function handleSignOut() {
    await signOut();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-slate-900">HRMS Platform</p>
            <p className="text-[11px] text-slate-500">{variant === 'platform' ? 'Platform console' : 'Organization HRMS'}</p>
          </div>
          <button className="ml-auto text-slate-400 lg:hidden" onClick={() => setMobileOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Workspace</p>
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/platform' || item.to === '/app'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                )
              }
            >
              {item.icon}
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              {variant === 'platform' ? <ShieldCheck className="h-4 w-4 text-brand-600" /> : <Building2 className="h-4 w-4 text-brand-600" />}
              {variant === 'platform' ? 'Super Admin' : (user?.organization?.name ?? 'Organization')}
            </div>
            {variant === 'organization' && user?.organization?.code && (
              <p className="mt-1 pl-6 text-[11px] text-slate-500">Code: {user.organization.code}</p>
            )}
          </div>
        </div>
      </aside>

      {mobileOpen && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setMobileOpen(false)} />}

      {/* Main */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-7">
          <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold text-slate-900">{title}</h1>
            {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <Bell className="h-5 w-5" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white" />
          </button>
          <div className="relative">
            <button
              onClick={() => setUserMenu((open) => !open)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1.5 pl-1.5 pr-2.5 hover:bg-slate-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-100 text-xs font-bold text-brand-700">
                {user?.name?.slice(0, 1).toUpperCase() ?? '?'}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block text-xs font-semibold text-slate-800">{user?.name}</span>
                <span className="block text-[10px] text-slate-500">{user?.role.replaceAll('_', ' ')}</span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
            {userMenu && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                <div className="border-b border-slate-100 px-3 py-2">
                  <p className="truncate text-sm font-semibold text-slate-800">{user?.name}</p>
                  <p className="truncate text-xs text-slate-500">{user?.email}</p>
                </div>
                <button
                  onClick={handleSignOut}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-rose-600"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-7 sm:px-7">{children}</main>
      </div>
    </div>
  );
}

export function QuickStatus({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-4 py-3">
      <span className="text-sm text-slate-600">{label}</span>
      {children}
    </div>
  );
}

export function RoleBadge({ role }: { role: string }) {
  return <Badge tone={role === 'SUPER_ADMIN' ? 'brand' : 'neutral'}>{role.replaceAll('_', ' ')}</Badge>;
}

export function SidebarHint({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-3 rounded-xl border border-brand-100 bg-brand-50/60 p-4">
      <div className="mt-0.5 text-brand-600">{icon}</div>
      <div>
        <p className="text-sm font-semibold text-brand-900">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-brand-800/80">{text}</p>
      </div>
    </div>
  );
}

export function NavWildcard() {
  return <ClipboardList className="h-4 w-4" />;
}
