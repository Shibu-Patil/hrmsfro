import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button, Card, Field, Input } from '../components/ui';
import { apiRequest, errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';

interface OneTimeInfo {
  email: string;
  name: string;
  organizationName: string | null;
  organizationCode: string | null;
  expiresAt: string;
}

export function AcceptInvitePage() {
  const [params] = useSearchParams();
  const queryToken = params.get('token') ?? '';
  const [token, setToken] = useState(queryToken);
  const [info, setInfo] = useState<OneTimeInfo | null>(null);
  const [infoError, setInfoError] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const { refreshUser } = useAuth();

  useEffect(() => {
    if (!token) {
      setInfoError('Paste the single-use token from your approval email, or open the full link.');
      return;
    }
    apiRequest<OneTimeInfo>(`/auth/one-time-info?token=${encodeURIComponent(token)}&purpose=INVITE`, { skipAuth: true })
      .then(({ data }) => {
        setInfo(data);
        setName(data.name);
      })
      .catch((caught) => setInfoError(errorMessage(caught)));
  }, [token]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await apiRequest('/auth/accept-invite', {
        method: 'POST',
        skipAuth: true,
        body: { token, newPassword: password, name },
      });
      await refreshUser().catch(() => undefined);
      setDone(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <AuthLayout eyebrow="Account activated" title="Your workspace is ready" description="Your administrator password has been set and the account is active.">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <p className="text-sm leading-relaxed text-emerald-900">
              Sign in with your email and organization code to start configuring your HRMS.
            </p>
          </div>
        </div>
        <Link to="/login" className="mt-6 block">
          <Button full icon={<ArrowRight className="h-4 w-4" />}>Go to sign in</Button>
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Organization approved"
      title="Set your administrator password"
      description="This link was sent after the Platform Super Admin approved your organization. It can only be used once."
    >
      {!token && (
        <div className="mb-5">
          <Field label="Invitation token" hint="Paste the token from the link in your email">
            <Input value={token} onChange={(e) => setToken(e.target.value.trim())} placeholder="Paste token" />
          </Field>
        </div>
      )}
      {infoError ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{infoError}</div>
      ) : !info ? (
        <Card className="p-5 text-sm text-slate-500">Validating your invitation…</Card>
      ) : (
        <>
          <Card className="mb-5 flex items-start gap-3 border-brand-100 bg-brand-50/60 p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <div className="text-sm">
              <p className="font-medium text-brand-900">
                {info.organizationName ? `${info.organizationName} · ` : ''}Administrator invite
              </p>
              <p className="mt-0.5 text-xs text-brand-800/80">{info.email}{info.organizationCode ? ` · Code: ${info.organizationCode}` : ''}</p>
            </div>
          </Card>
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
            <Field label="Full name" htmlFor="invite-name" required>
              <Input id="invite-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Password" htmlFor="invite-password" required>
              <Input id="invite-password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters, with a letter and a number" />
            </Field>
            <Field label="Confirm password" htmlFor="invite-confirm" required>
              <Input id="invite-confirm" type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
            <Button type="submit" full loading={loading} icon={!loading ? <ArrowRight className="h-4 w-4" /> : undefined}>
              Activate account
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
