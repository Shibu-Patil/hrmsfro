import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, Mail, Building2 } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button, Field, Input } from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import { ApiError, errorMessage } from '../api/client';

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizationCode, setOrganizationCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await signIn(email, password, organizationCode.trim() || undefined);
      navigate(result.user.role === 'SUPER_ADMIN' ? '/platform' : '/app', { replace: true });
    } catch (caught) {
      if (caught instanceof ApiError && ['INVITE_PENDING', 'ORGANIZATION_NOT_ACTIVE', 'ORGANIZATION_SUSPENDED'].includes(caught.code)) {
        navigate('/pending', { state: { email, organizationCode, code: caught.code } });
        return;
      }
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to your workspace"
      description="Use your organization code when signing in as an organization member. Platform administrators sign in with email only."
      footer={
        <p>
          New to the platform? <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">Register an organization</Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
        )}
        <Field label="Email address" htmlFor="email" required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              className="pl-10"
            />
          </div>
        </Field>
        <Field label="Password" htmlFor="password" required>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              className="pl-10"
            />
          </div>
        </Field>
        <Field label="Organization code" htmlFor="organizationCode" hint="Leave empty unless the same email exists in more than one organization">
          <div className="relative">
            <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="organizationCode"
              value={organizationCode}
              onChange={(event) => setOrganizationCode(event.target.value.toUpperCase())}
              placeholder="e.g. ABCTE-A1B2C3"
              className="pl-10 uppercase"
            />
          </div>
        </Field>
        <div className="flex items-center justify-end">
          <Link to="/forgot-password" className="text-sm font-medium text-brand-600 hover:text-brand-700">Forgot password?</Link>
        </div>
        <Button type="submit" full loading={loading} icon={!loading ? <ArrowRight className="h-4 w-4" /> : undefined}>
          Sign in
        </Button>
      </form>

    </AuthLayout>
  );
}
