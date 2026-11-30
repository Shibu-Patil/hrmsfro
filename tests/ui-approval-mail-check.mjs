import { chromium } from 'playwright';

const BASE = 'http://localhost:5175';
const API = 'https://hrmsbac.onrender.com/api/v1';
const TO = process.env.TEST_ADMIN_EMAIL ?? 'admin@example.com';
const PASSWORD = process.env.SUPER_ADMIN_PASSWORD ?? 'set-SUPER_ADMIN_PASSWORD-in-env';
const stamp = Date.now().toString().slice(-6);
const orgName = `UIMail ${stamp}`;
const orgEmail = `uimailorg${stamp}@example.com`;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const hosts = [];
page.on('request', (req) => {
  if (req.url().includes('/api/v1/')) hosts.push(new URL(req.url()).host);
});

async function api(path, { method = 'GET', body, token } = {}) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`${path}: ${JSON.stringify(j.error)}`);
  return j.data;
}

try {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email address').fill('superadmin@hrms.local');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/platform');

  // GuestRoute redirects logged-in users away from /register.
  await page.getByRole('button', { name: /Shubham/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('**/login');

  await page.goto(`${BASE}/register`);
  await page.getByLabel('Organization name').fill(orgName);
  await page.getByLabel('Organization email').fill(orgEmail);
  await page.getByLabel('Contact number').fill('+910000000000');
  await page.getByLabel('Full name').fill('Shubham');
  await page.getByLabel('Work email').fill(TO);
  await page.getByRole('button', { name: 'Submit registration' }).click();
  await page.waitForURL('**/pending');

  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email address').fill('superadmin@hrms.local');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/platform');

  await page.goto(`${BASE}/platform/organizations`);
  await page.getByPlaceholder('Search name, code or email').fill(orgName);
  await page.getByRole('row', { name: new RegExp(orgName) }).getByRole('button', { name: 'Review' }).click();
  await page.getByRole('button', { name: 'Approve & email invite' }).click();
  await page.getByText(/Approved|Organization registry/).first().waitFor({ timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(3000);

  const uniqueHosts = [...new Set(hosts)];
  console.log('API hosts called by UI:', uniqueHosts.join(', '));

  const admin = await api('/auth/login', { method: 'POST', body: { email: 'superadmin@hrms.local', password: PASSWORD } });
  const orgs = await api('/platform/organizations?search=' + encodeURIComponent(orgName), { token: admin.accessToken });
  const org = orgs.organizations.find((o) => o.name === orgName);
  console.log('org status:', org?.status);
  const logs = await api('/platform/email-logs?limit=30', { token: admin.accessToken });
  const invites = logs.emails.filter((e) => e.metadata?.organizationId === org?.id && e.template === 'admin-invite');
  for (const mail of invites) {
    console.log(JSON.stringify({ to: mail.to, status: mail.status, provider: mail.provider, error: mail.error }));
  }
  console.log('expected admin email:', TO);
  console.log('expected org email:', orgEmail);
} finally {
  await browser.close();
}
