import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowLeft, Building2, ShieldCheck, Users } from 'lucide-react';

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-white">
      {/* Brand panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-slate-900 px-12 py-12 text-white lg:flex">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-600/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-sky-500/10 blur-3xl" />
        <Link to="/" className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500">
            <Activity className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">HRMS Platform</span>
        </Link>

        <div className="relative max-w-md">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-brand-300">One platform. Every organization.</p>
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            People, policies and payroll — configured, not coded.
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-slate-300">
            A multi-tenant HRMS engine with organization hierarchies, company-level overrides, reusable workflows and
            complete auditability.
          </p>
          <div className="mt-9 space-y-4">
            {[
              { icon: <Building2 className="h-4 w-4" />, text: 'Flexible organization and company structures' },
              { icon: <Users className="h-4 w-4" />, text: 'Dynamic employee profiles and custom fields' },
              { icon: <ShieldCheck className="h-4 w-4" />, text: 'Tenant isolation with audited privileged access' },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-brand-300">{item.icon}</span>
                {item.text}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex w-full flex-col justify-center px-6 py-12 sm:px-12 lg:w-1/2">
        <div className="mx-auto w-full max-w-md">
          <Link to="/login" className="mb-8 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </Link>
          {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-600">{eyebrow}</p>}
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
          {description && <p className="mt-2 text-sm leading-relaxed text-slate-500">{description}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 border-t border-slate-100 pt-6 text-sm text-slate-500">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
