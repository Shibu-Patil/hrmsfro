import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, KeyRound } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button, Card, Field, Input } from '../components/ui';
import { apiRequest, errorMessage } from '../api/client';

interface OneTimeInfo {
  email: string;
  name: string;
  organizationName: string | null;
  organizationCode: string | null;
  expiresAt: string;
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [info, setInfo] = useState<OneTimeInfo | null>(null);
  const [infoError, setInfoError] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      setInfoError('This link is missing its token. Open the link from your email.');
      return;
    }
    apiRequest<OneTimeInfo>(`/auth/one-time-info?token=${encodeURIComponent(token)}&purpose=RESET`, { skipAuth: true })
      .then(({ data }) => setInfo(data))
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
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        skipAuth: true,
        body: { token, newPassword: password },
      });
      setDone(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <AuthLayout eyebrow="All set" title="Password updated" description="Your password has been reset. All other active sessions were signed out.">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <p className="text-sm leading-relaxed text-emerald-900">You can now sign in with your new password.</p>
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
      eyebrow="Account recovery"
      title="Choose a new password"
      description="Use at least 8 characters with both a letter and a number."
    >
      {infoError ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{infoError}</div>
      ) : !info ? (
        <Card className="p-5 text-sm text-slate-500">Validating your link…</Card>
      ) : (
        <>
          <Card className="mb-5 flex items-start gap-3 border-brand-100 bg-brand-50/60 p-4">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <div className="text-sm">
              <p className="font-medium text-brand-900">Resetting password for {info.name}</p>
              <p className="mt-0.5 text-xs text-brand-800/80">{info.email}{info.organizationName ? ` · ${info.organizationName}` : ''}</p>
            </div>
          </Card>
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
            <Field label="New password" htmlFor="new-password" required>
              <Input id="new-password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
            </Field>
            <Field label="Confirm password" htmlFor="confirm-password" required>
              <Input id="confirm-password" type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat your new password" />
            </Field>
            <Button type="submit" full loading={loading} icon={!loading ? <ArrowRight className="h-4 w-4" /> : undefined}>
              Update password
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
