import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button, Field, Input } from '../components/ui';
import { apiRequest, errorMessage } from '../api/client';
import type { Organization } from '../types';

interface RegisterPayload {
  name: string;
  legalName: string;
  email: string;
  phone: string;
  adminName: string;
  adminEmail: string;
  adminPhone: string;
  address: { city: string; country: string };
}

const initial: RegisterPayload = {
  name: '',
  legalName: '',
  email: '',
  phone: '',
  adminName: '',
  adminEmail: '',
  adminPhone: '',
  address: { city: '', country: '' },
};

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<RegisterPayload>(initial);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function set(key: keyof RegisterPayload, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await apiRequest<{ organization: Organization }>('/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: {
          ...form,
          legalName: form.legalName || undefined,
          adminPhone: form.adminPhone || undefined,
          address: { city: form.address.city, country: form.address.country },
        },
      });
      navigate('/pending', {
        state: { email: data.organization.adminEmail, organizationCode: data.organization.code, submitted: true },
      });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Register your organization"
      description="Submit your details for review. A Platform Super Admin will approve the request and email a single-use link to set the administrator password."
      footer={<p>Already registered? <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">Sign in</Link></p>}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organization name" htmlFor="name" required>
            <Input id="name" required value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="ABC Technologies" />
          </Field>
          <Field label="Legal name" htmlFor="legalName">
            <Input id="legalName" value={form.legalName} onChange={(e) => set('legalName', e.target.value)} placeholder="ABC Technologies Pvt Ltd" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organization email" htmlFor="email" required hint="A copy of the approval invite is also sent to this address">
            <Input id="email" type="email" required value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="contact@abc.com" />
          </Field>
          <Field label="Contact number" htmlFor="phone" required>
            <Input id="phone" required value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 98765 43210" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="City" htmlFor="city">
            <Input id="city" value={form.address.city} onChange={(e) => setForm((c) => ({ ...c, address: { ...c.address, city: e.target.value } }))} placeholder="Mumbai" />
          </Field>
          <Field label="Country" htmlFor="country">
            <Input id="country" value={form.address.country} onChange={(e) => setForm((c) => ({ ...c, address: { ...c.address, country: e.target.value } }))} placeholder="India" />
          </Field>
        </div>
        <div className="border-t border-slate-100 pt-5">
          <p className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">Administrator</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="adminName" required>
              <Input id="adminName" required value={form.adminName} onChange={(e) => set('adminName', e.target.value)} placeholder="Jane Doe" />
            </Field>
            <Field label="Work email" htmlFor="adminEmail" required hint="Administrator login email — the password-setup link is sent here">
              <Input id="adminEmail" type="email" required value={form.adminEmail} onChange={(e) => set('adminEmail', e.target.value)} placeholder="jane@abc.com" />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Administrator phone" htmlFor="adminPhone">
              <Input id="adminPhone" value={form.adminPhone} onChange={(e) => set('adminPhone', e.target.value)} placeholder="+91 98765 43210" />
            </Field>
          </div>
        </div>
        <Button type="submit" full loading={loading} icon={!loading ? <ArrowRight className="h-4 w-4" /> : undefined}>
          Submit registration
        </Button>
      </form>
    </AuthLayout>
  );
}
