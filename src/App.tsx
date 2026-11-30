import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { ToastProvider, Card, Spinner } from './components/ui';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { PendingPage } from './pages/PendingPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { AcceptInvitePage } from './pages/AcceptInvitePage';
import { PlatformDashboard } from './pages/platform/PlatformDashboard';
import { OrganizationsPage } from './pages/platform/OrganizationsPage';
import { AuditPage as PlatformAuditPage } from './pages/platform/AuditPage';
import { OrgDashboard } from './pages/org/OrgDashboard';
import { CompaniesPage } from './pages/org/CompaniesPage';
import { EmployeesPage } from './pages/org/EmployeesPage';
import { AttendancePage } from './pages/org/AttendancePage';
import { PayrollPage } from './pages/org/PayrollPage';
import { ConfigurationPage } from './pages/org/ConfigurationPage';
import { SettingsPage } from './pages/org/SettingsPage';
import { AuditPage as OrgAuditPage } from './pages/org/AuditPage';

function GuestRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (user) return <Navigate to={user.role === 'SUPER_ADMIN' ? '/platform' : '/app'} replace />;
  return <>{children}</>;
}

function PlatformRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'SUPER_ADMIN') return <Navigate to="/app" replace />;
  return <>{children}</>;
}

function OrganizationRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'SUPER_ADMIN') return <Navigate to="/platform" replace />;
  return <>{children}</>;
}

function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  return <Navigate to={user ? (user.role === 'SUPER_ADMIN' ? '/platform' : '/app') : '/login'} replace />;
}

function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <Card className="max-w-md p-8 text-center">
        <p className="text-5xl font-bold text-brand-600">404</p>
        <p className="mt-3 text-lg font-semibold text-slate-800">Page not found</p>
        <p className="mt-1 text-sm text-slate-500">The page you requested does not exist.</p>
        <a href="/" className="mt-6 inline-block text-sm font-semibold text-brand-600 hover:text-brand-700">Return home</a>
      </Card>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<HomeRoute />} />
            <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
            <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
            <Route path="/forgot-password" element={<GuestRoute><ForgotPasswordPage /></GuestRoute>} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/accept-invite" element={<AcceptInvitePage />} />
            <Route path="/pending" element={<PendingPage />} />

            <Route path="/platform" element={<PlatformRoute><PlatformDashboard /></PlatformRoute>} />
            <Route path="/platform/organizations" element={<PlatformRoute><OrganizationsPage /></PlatformRoute>} />
            <Route path="/platform/audit" element={<PlatformRoute><PlatformAuditPage /></PlatformRoute>} />

            <Route path="/app" element={<OrganizationRoute><OrgDashboard /></OrganizationRoute>} />
            <Route path="/app/companies" element={<OrganizationRoute><CompaniesPage /></OrganizationRoute>} />
            <Route path="/app/employees" element={<OrganizationRoute><EmployeesPage /></OrganizationRoute>} />
            <Route path="/app/attendance" element={<OrganizationRoute><AttendancePage /></OrganizationRoute>} />
            <Route path="/app/payroll" element={<OrganizationRoute><PayrollPage /></OrganizationRoute>} />
            <Route path="/app/configuration" element={<OrganizationRoute><ConfigurationPage /></OrganizationRoute>} />
            <Route path="/app/settings" element={<OrganizationRoute><SettingsPage /></OrganizationRoute>} />
            <Route path="/app/audit" element={<OrganizationRoute><OrgAuditPage /></OrganizationRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
