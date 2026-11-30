/**
 * Browser test of the React SPA pointed at the deployed Render backend.
 * Requires frontend/.env: VITE_API_URL=https://hrmsbac.onrender.com/api/v1
 * Run: npm run test:ui:live
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE = process.env.UI_URL ?? 'http://localhost:5175';
const API_HOST = 'hrmsbac.onrender.com';
const stamp = Date.now().toString().slice(-6);
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const apiCalls = [];
page.on('response', (response) => {
  if (response.url().includes(API_HOST)) apiCalls.push(`${response.request().method()} ${new URL(response.url()).pathname} ${response.status()}`);
});
page.on('pageerror', (error) => console.error('  [browser error]', error.message));

let failures = 0;
async function step(label, fn) {
  try {
    await fn();
    console.log(`  ✓ ${label}`);
  } catch (error) {
    failures += 1;
    console.error(`  ✗ ${label}\n    ${error.message}`);
    await page.screenshot({ path: `test-results/live-failure-${Date.now()}.png`, fullPage: true }).catch(() => undefined);
  }
}

try {
  console.log(`\nLive UI test — frontend ${BASE}, backend https://${API_HOST}`);

  await step('root redirects to login', async () => {
    await page.goto(BASE);
    await page.waitForURL('**/login');
    await page.getByLabel('Email address').waitFor();
  });

  await step('protected route redirects anonymous user to login', async () => {
    await page.goto(`${BASE}/app`);
    await page.waitForURL('**/login');
  });

  await step('Super Admin signs in against Render backend', async () => {
    await page.goto(`${BASE}/login`);
    await page.getByLabel('Email address').fill('superadmin@hrms.local');
    await page.getByLabel('Password').fill(process.env.SUPER_ADMIN_PASSWORD ?? 'set-SUPER_ADMIN_PASSWORD-in-env');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL('**/platform');
    await page.getByText('Platform overview').waitFor();
  });

  await step('platform organizations load from Render', async () => {
    await page.goto(`${BASE}/platform/organizations`);
    await page.getByPlaceholder('Search name, code or email').waitFor();
    await page.getByRole('row').nth(1).waitFor();
  });

  await step('sign out of Super Admin', async () => {
    await page.getByRole('button', { name: /Platform Super Admin/ }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL('**/login');
  });

  await step('organization registration submits to Render', async () => {
    await page.goto(`${BASE}/register`);
    await page.getByLabel('Organization name').fill(`Live UI ${stamp}`);
    await page.getByLabel('Organization email').fill(`liveui${stamp}@example.com`);
    await page.getByLabel('Contact number').fill('+910000000000');
    await page.getByLabel('Full name').fill('Live Admin');
    await page.getByLabel('Work email').fill(`liveadmin${stamp}@example.com`);
    await page.getByRole('button', { name: 'Submit registration' }).click();
    await page.waitForURL('**/pending');
    await page.getByText('Waiting for approval').waitFor();
  });

  await step('forgot-password works with real email provider (no preview link shown)', async () => {
    await page.goto(`${BASE}/forgot-password`);
    await page.getByLabel('Email address').fill('superadmin@hrms.local');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await page.getByText('Reset link sent').waitFor();
    const preview = await page.locator('a[href*="/reset-password?token="]').count();
    assert.equal(preview, 0, 'real email provider must not expose a preview link');
  });

  const liveCalls = apiCalls.filter((entry) => entry.startsWith('GET') || entry.startsWith('POST'));
  assert.ok(liveCalls.some((entry) => entry.includes('200')), 'no successful Render API calls observed');
  console.log(`\n  Render API calls observed: ${liveCalls.length}`);
  console.log(`  Sample: ${liveCalls.slice(0, 5).join(' | ')}`);
  console.log(failures === 0 ? '\nALL LIVE UI CHECKS PASSED\n' : `\n${failures} LIVE UI CHECK(S) FAILED\n`);
} finally {
  await browser.close();
}
