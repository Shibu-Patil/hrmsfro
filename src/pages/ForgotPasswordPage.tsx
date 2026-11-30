import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ExternalLink, Mail } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button, Field, Input } from '../components/ui';
import { apiRequest, errorMessage } from '../api/client';

interface ForgotResult {
  message: string;
  previewLink?: string;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [organizationCode, setOrganizationCode] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [previewLink, setPreviewLink] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await apiRequest<ForgotResult>('/auth/forgot-password', {
        method: 'POST',
        skipAuth: true,
        body: { email, ...(organizationCode ? { organizationCode } : {}) },
      });
      setSent(true);
      setPreviewLink(data.previewLink);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <AuthLayout
        eyebrow="Check your inbox"
        title="Reset link sent"
        description="If an active account matches those details, a single-use password reset link has been emailed to it."
      >
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-semibold text-emerald-900">Request complete</p>
              <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                The link expires in 60 minutes and can only be used once. If you do not see the email, check your spam folder.
              </p>
            </div>
          </div>
        </div>
        {previewLink && (
          <div className="mt-5 rounded-xl border border-dashed border-brand-300 bg-brand-50/60 p-4">
            <p className="text-xs font-semibold text-brand-800">Test delivery link</p>
            <a href={previewLink} className="mt-2 inline-flex items-center gap-1.5 break-all text-sm font-medium text-brand-700 underline">
              Open the reset link <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
        <Link to="/login" className="mt-6 block">
          <Button variant="secondary" full>Return to sign in</Button>
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Forgot your password?"
      description="Enter your account email. Organization members should also provide their organization code."
      footer={<p>Remembered it? <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">Sign in</Link></p>}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
        <Field label="Email address" htmlFor="email" required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="pl-10" />
          </div>
        </Field>
        <Field label="Organization code" htmlFor="organizationCode" hint="Leave empty unless the same email exists in more than one organization">
          <Input id="organizationCode" value={organizationCode} onChange={(e) => setOrganizationCode(e.target.value.toUpperCase())} placeholder="e.g. ABCTE-A1B2C3" className="uppercase" />
        </Field>
        <Button type="submit" full loading={loading} icon={!loading ? <ArrowRight className="h-4 w-4" /> : undefined}>
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  );
}
