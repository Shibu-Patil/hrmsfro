import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock3, MailCheck } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button, Card } from '../components/ui';

interface PendingState {
  email?: string;
  organizationCode?: string;
  submitted?: boolean;
  code?: string;
}

export function PendingPage() {
  const location = useLocation();
  const state = (location.state ?? {}) as PendingState;
  const suspended = state.code === 'ORGANIZATION_SUSPENDED';

  return (
    <AuthLayout
      eyebrow="Approval required"
      title={suspended ? 'Your organization is suspended' : 'Waiting for approval'}
      description={
        suspended
          ? 'Your workspace access has been paused by the platform administrator. Contact support for details.'
          : 'Your organization must be approved by a Platform Super Admin before HRMS features become available.'
      }
    >
      <Card className="p-5">
        <div className="space-y-5">
          <div className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-800">Registration submitted</p>
              <p className="mt-0.5 text-xs text-slate-500">The platform administrator has been notified by email.</p>
            </div>
          </div>
          <div className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <Clock3 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-800">Review in progress</p>
              <p className="mt-0.5 text-xs text-slate-500">You will receive an approval email with a single-use link.</p>
            </div>
          </div>
          <div className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <MailCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-800">Set your password</p>
              <p className="mt-0.5 text-xs text-slate-500">Open the emailed link to activate your administrator account.</p>
            </div>
          </div>
        </div>

        {(state.organizationCode || state.email) && (
          <div className="mt-6 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
            {state.organizationCode && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Organization code</span>
                <span className="font-mono font-semibold text-slate-800">{state.organizationCode}</span>
              </div>
            )}
            {state.email && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Administrator</span>
                <span className="truncate font-medium text-slate-800">{state.email}</span>
              </div>
            )}
          </div>
        )}
      </Card>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link to="/login" className="flex-1">
          <Button variant="secondary" full>Back to sign in</Button>
        </Link>
        <Link to="/accept-invite" className="flex-1">
          <Button full icon={<ArrowRight className="h-4 w-4" />}>I have an approval link</Button>
        </Link>
      </div>
    </AuthLayout>
  );
}
