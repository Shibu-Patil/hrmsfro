/**
 * Browser-level end-to-end test of the React UI.
 * Requires both services running:
 *   cd backend && npm run dev
 *   cd frontend && npm run dev
 * Then:  npm run test:ui
 *
 * Uses the cached Playwright Chromium browser; no inbox needed because the
 * backend runs with EMAIL_PROVIDER=preview.
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE = process.env.UI_URL ?? 'http://localhost:5175';
const stamp = Date.now().toString().slice(-6);
const orgName = `UI Org ${stamp}`;
const orgEmail = `uiorg${stamp}@example.com`;
const adminEmail = `uiadmin${stamp}@example.com`;
const firstPassword = 'UiTestPass123!';
const secondPassword = 'UiResetPass456!';
const today = new Date().toISOString().slice(0, 10);

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.on('pageerror', (error) => console.error('  [browser error]', error.message));

async function step(label, fn) {
  try {
    await fn();
    console.log(`  ✓ ${label}`);
  } catch (error) {
    console.error(`  ✗ ${label}\n    ${error.message}`);
    await page.screenshot({ path: `test-results/failure-${Date.now()}.png`, fullPage: true }).catch(() => undefined);
    throw error;
  }
}

async function signIn(email, password, organizationCode = '') {
  await page.goto(`${BASE}/login`);
  // A previous session in this browser context would redirect GuestRoute away from /login.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByLabel('Email address').waitFor();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByLabel('Organization code').fill(organizationCode);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

try {
  console.log('\nUI 1. Register organization');
  await step('registration form submits and shows pending status', async () => {
    await page.goto(`${BASE}/register`);
    await page.getByLabel('Organization name').fill(orgName);
    await page.getByLabel('Organization email').fill(orgEmail);
    await page.getByLabel('Contact number').fill('+910000000000');
    await page.getByLabel('Full name').fill('UI Administrator');
    await page.getByLabel('Work email').fill(adminEmail);
    await page.getByRole('button', { name: 'Submit registration' }).click();
    await page.waitForURL('**/pending');
    await page.getByText('Waiting for approval').waitFor();
  });

  const organizationCode = (await page.locator('.font-mono').first().textContent())?.trim() ?? '';
  assert.match(organizationCode, /^[A-Z0-9]{3,5}-[A-Z2-9]{6}$/);

  console.log('\nUI 2. Super Admin approves organization');
  await step('super admin signs in', async () => {
    await signIn('superadmin@hrms.local', process.env.SUPER_ADMIN_PASSWORD ?? 'set-SUPER_ADMIN_PASSWORD-in-env');
    await page.waitForURL('**/platform');
    await page.getByText('Platform overview').waitFor();
  });

  await step('organization review and approval', async () => {
    await page.goto(`${BASE}/platform/organizations`);
    await page.getByPlaceholder('Search name, code or email').fill(orgName);
    await page.getByRole('row', { name: new RegExp(orgName) }).getByRole('button', { name: 'Review' }).click();
    await page.getByRole('button', { name: 'Approve & email invite' }).click();
    await page.getByText('Setup link', { exact: true }).waitFor({ timeout: 15000 });
  });

  const inviteLink = await page.locator('a[href*="/accept-invite?token="]').first().getAttribute('href');
  assert.ok(inviteLink, 'approval email preview link missing');

  console.log('\nUI 3. Administrator activates account from emailed link');
  const invitePage = await context.newPage();
  await step('invite link validates and sets password', async () => {
    await invitePage.goto(inviteLink);
    await invitePage.getByText('Administrator invite').waitFor();
    await invitePage.locator('#invite-name').fill('UI Administrator');
    await invitePage.locator('#invite-password').fill(firstPassword);
    await invitePage.locator('#invite-confirm').fill(firstPassword);
    await invitePage.getByRole('button', { name: 'Activate account' }).click();
    await invitePage.getByText('Your workspace is ready').waitFor();
  });
  await invitePage.close();

  console.log('\nUI 4. Organization administrator workspace');
  await step('admin signs in with organization code', async () => {
    // The browser still holds the Super Admin session from the approval step.
    await page.evaluate(() => localStorage.clear());
    await signIn(adminEmail, firstPassword, organizationCode);
    await page.waitForURL('**/app');
    await page.getByText('Your HRMS workspace is active').waitFor();
  });

  await step('two companies created through the UI', async () => {
    await page.getByRole('link', { name: 'Companies' }).click();
    await page.getByRole('button', { name: 'New company' }).click();
    await page.getByLabel('Company name').fill(`UI Company ${stamp}`);
    await page.getByLabel('Company code').fill(`UI-${stamp.slice(-3)}`);
    await page.getByRole('button', { name: 'Create company' }).click();
    await page.getByText(`UI Company ${stamp}`).waitFor();
    await page.getByRole('button', { name: 'New company' }).click();
    await page.getByLabel('Company name').fill(`UI Consulting ${stamp}`);
    await page.getByLabel('Company code').fill(`UIC-${stamp.slice(-3)}`);
    await page.getByRole('button', { name: 'Create company' }).click();
    await page.getByText(`UI Consulting ${stamp}`).waitFor();
  });

  await step('employee added through the UI', async () => {
    await page.getByRole('link', { name: 'Employees' }).click();
    await page.getByRole('button', { name: 'Add employee' }).click();
    await page.getByLabel('Full name').fill('UI Test Employee');
    await page.getByLabel('Email').fill(`uiemployee${stamp}@example.com`);
    await page.getByLabel('Department').fill('Quality');
    await page.locator('form').getByRole('button', { name: 'Add employee' }).click();
    await page.getByText('UI Test Employee').waitFor();
  });

  await step('employee assigned to another company for one day', async () => {
    const row = page.getByRole('row', { name: /UI Test Employee/ });
    await row.getByRole('button', { name: 'Assign company' }).click();
    await page.locator('select').last().selectOption({ label: `UI Consulting ${stamp}` });
    await page.locator('#assignment-from').fill(today);
    await page.locator('#assignment-to').fill(today);
    await page.locator('#assignment-reason').fill('UI one-day move');
    await page.getByRole('button', { name: 'Save assignment' }).click();
    await row.getByRole('button', { name: 'Assign company' }).click();
    await page.getByText('UI one-day move').waitFor();
    await page.getByRole('button', { name: 'Cancel' }).click();
  });

  console.log('\nUI 5. Attendance + approval through the UI');
  await step('attendance record added', async () => {
    await page.getByRole('link', { name: 'Attendance' }).click();
    await page.getByRole('button', { name: 'Records' }).click();
    await page.getByRole('button', { name: 'Add record' }).click();
    await page.getByLabel('Employee').selectOption({ index: 1 });
    await page.locator('#att-date').fill(today);
    await page.getByLabel('Check in').fill('09:00');
    await page.getByLabel('Check out').fill('18:00');
    await page.getByRole('button', { name: 'Save record' }).click();
    await page.getByRole('row', { name: /UI Test Employee/ }).waitFor();
  });

  await step('correction requested and approved', async () => {
    await page.getByRole('row', { name: /UI Test Employee/ }).getByRole('button', { name: 'Request correction' }).click();
    await page.getByLabel('New check out').fill('19:30');
    await page.getByLabel('Reason').fill('Verified late departure with manager');
    await page.getByRole('button', { name: 'Submit for approval' }).click();
    await page.getByRole('button', { name: /Corrections/ }).click();
    await page.getByText('Verified late departure with manager').waitFor();
    await page.getByRole('button', { name: 'Review' }).click();
    await page.getByPlaceholder('Add a note for the requester').fill('Approved after verification');
    await page.getByRole('button', { name: 'Approve & apply' }).click();
    await page.getByRole('button', { name: 'Records' }).click();
    const row = page.getByRole('row', { name: /UI Test Employee/ });
    await row.getByText('19:30').waitFor();
    await row.getByText('10.5').waitFor();
  });

  console.log('\nUI 6. Customizable payroll through the UI');
  await step('fortnightly settings, salary and preview', async () => {
    await page.getByRole('link', { name: 'Payroll' }).click();
    await page.getByRole('button', { name: 'New settings version' }).click();
    await page.locator('select').nth(0).selectOption({ label: `UI Consulting ${stamp}` });
    await page.locator('select').nth(1).selectOption('FORTNIGHTLY');
    await page.getByPlaceholder('1,20').fill('1,20');
    await page.getByPlaceholder('INR').fill('USD');
    await page.getByRole('button', { name: 'Save settings' }).click();
    await page.getByText('FORTNIGHTLY').first().waitFor();

    await page.getByRole('button', { name: 'Salaries' }).click();
    await page.getByRole('button', { name: 'Assign salary' }).click();
    await page.locator('select').first().selectOption({ label: 'UI Test Employee' });
    await page.getByPlaceholder('from settings').fill('');
    await page.getByRole('button', { name: 'Save salary' }).click();
    await page.getByText('10000').first().waitFor();

    await page.getByRole('button', { name: 'Preview' }).click();
    await page.locator('select').nth(0).selectOption({ label: `UI Consulting ${stamp}` });
    await page.getByRole('button', { name: 'Generate preview' }).click();
    await page.getByText('USD').first().waitFor();
    await page.getByRole('row', { name: /UI Test Employee/ }).waitFor();
  });

  console.log('\nUI 7. Configuration + audit');
  await step('configuration override saved', async () => {
    await page.getByRole('link', { name: 'Configuration' }).click();
    const row = page.getByRole('row', { name: /Annual Leave Days/ });
    await row.getByRole('button', { name: /Override/ }).click();
    await page.locator('textarea').last().fill('24');
    await page.getByRole('button', { name: 'Save override' }).click();
    await row.getByText('24').waitFor();
  });

  await step('audit log shows approval', async () => {
    await page.getByRole('link', { name: 'Audit log' }).click();
    await page.getByText('ATTENDANCE CORRECTION APPROVED').first().waitFor();
  });

  console.log('\nUI 8. Password reset through the UI');
  await step('forgot-password link resets password', async () => {
    await page.getByRole('button', { name: /UI Administrator/ }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL('**/login');
    await page.goto(`${BASE}/forgot-password`);
    await page.getByLabel('Email address').fill(adminEmail);
    await page.getByLabel('Organization code').fill(organizationCode);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await page.getByText('Reset link sent').waitFor();
    const resetLink = await page.locator('a[href*="/reset-password?token="]').first().getAttribute('href');
    assert.ok(resetLink, 'reset email preview link missing');

    const resetPage = await context.newPage();
    await resetPage.goto(resetLink);
    await resetPage.locator('#new-password').fill(secondPassword);
    await resetPage.locator('#confirm-password').fill(secondPassword);
    await resetPage.getByRole('button', { name: 'Update password' }).click();
    await resetPage.getByText('Password updated').waitFor();
    await resetPage.close();

    await signIn(adminEmail, secondPassword, organizationCode);
    await page.waitForURL('**/app');
  });

  console.log('\nAll UI checks passed.\n');
} finally {
  await browser.close();
}
