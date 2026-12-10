import test, { before, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import authReducer, { loginUser } from '../src/store/slices/authSlice';
import captchaReducer from '../src/store/slices/captchaSlice';
import { defaultCaptchaSettings } from '../src/lib/captcha-config';
import { SALES_CHECKPOINTS } from '../src/lib/sales-flow';
let ui: typeof import('@testing-library/react');
let Simulator: typeof import('../src/components/sales/SalesSimulator').default;
before(async () => {
  const require = createRequire(import.meta.url);
  require.extensions['.css'] = module => { module.exports = {}; };
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost' });
  Object.assign(globalThis, { window: dom.window, self: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, MutationObserver: dom.window.MutationObserver, localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
  ui = await import('@testing-library/react');
  Simulator = (await import('../src/components/sales/SalesSimulator')).default;
});
afterEach(() => { ui.cleanup(); localStorage.clear(); sessionStorage.clear(); });
for (const stage of SALES_CHECKPOINTS) test(`A wrong CAPTCHA clears only the ${stage} screen, requires new selections and can then finish its checkpoint`, async context => {
  const constants = { project: .5, payment: 0, method: .34, search: .25 };
  context.mock.method(Math, 'random', () => constants[stage]);
  const settings = { ...defaultCaptchaSettings(), requiredCount: 1, allowedTypes: ['number'], stepWaitSeconds: 0 };
  let started = false;
  context.mock.method(globalThis, 'fetch', async (path: string, options?: RequestInit) => {
    if (path.includes('captcha-settings')) return Response.json({ settings });
    if (path === '/api/sales/runs') {
      const body = JSON.parse(options!.body as string);
      assert.equal(body.resetOnCaptchaFailure, true); assert.equal(body.plan[0].stage, stage); started = true;
      return Response.json({ id: 'a'.repeat(64), targetHome: null, stepWaitSeconds: 0 });
    }
    assert.match(path, /\/sales\/runs\/.*\/events/);
    return Response.json({ ok: true });
  });
  const store = configureStore({ reducer: { auth: authReducer, captcha: captchaReducer } });
  const user = { uid: 'test-student', email: 'student@example.com', name: 'Student', status: 'user' as const };
  store.dispatch(loginUser.fulfilled(user, 'login', { email: user.email, password: 'test-only-password' }));
  const router = { back() {}, forward() {}, refresh() {}, hmrRefresh() {}, push() {}, replace() {}, prefetch: async () => {} };
  const view = ui.render(<AppRouterContext.Provider value={router}><Provider store={store}><Simulator /></Provider></AppRouterContext.Provider>);
  await ui.waitFor(() => assert.ok(view.getByLabelText('Layihəni seçin')));
  assert.equal(started, true);
  const fill = (screen: typeof stage) => {
    if (screen === 'project') ui.fireEvent.change(view.getByLabelText('Layihəni seçin'), { target: { value: '300016' } });
    else if (screen === 'payment') ui.fireEvent.click(view.getByLabelText('Öz vəsaiti hesabına'));
    else if (screen === 'method') ui.fireEvent.click(view.getByLabelText('Ünvan üzrə'));
    else for (const [label, value] of [['Bina nömrəsi', '2'], ['Giriş nömrəsi', '307'], ['Mərtəbə nömrəsi', '5'], ['Mənzil nömrəsi', '3']]) ui.fireEvent.change(view.getByLabelText(label), { target: { value } });
  };
  const proceed = (screen: typeof stage) => ui.fireEvent.click(view.getByRole('button', { name: screen === 'search' ? 'Axtar' : /^Növbəti/ }));
  for (const screen of SALES_CHECKPOINTS) { fill(screen); proceed(screen); if (screen === stage) break; }
  const dialog = view.getByRole('dialog');
  for (let i = 0; i < 6; i++) ui.fireEvent.click(ui.within(dialog).getByRole('button', { name: '0' }));
  await ui.waitFor(() => assert.ok(!view.queryByRole('dialog')), { timeout: 2500 });
  if (stage === 'project') assert.equal((view.getByLabelText('Layihəni seçin') as HTMLSelectElement).value, '');
  else if (stage === 'payment') for (const label of ['Öz vəsaiti hesabına', 'İpoteka krediti hesabına']) assert.equal((view.getByLabelText(label) as HTMLInputElement).checked, false);
  else if (stage === 'method') assert.equal((view.getByLabelText('Ünvan üzrə') as HTMLInputElement).checked, false);
  else for (const label of ['Bina nömrəsi', 'Giriş nömrəsi', 'Mərtəbə nömrəsi', 'Mənzil nömrəsi']) assert.equal((view.getByLabelText(label) as HTMLSelectElement).value, '');
  assert.equal((view.getByRole('button', { name: stage === 'search' ? 'Axtar' : /^Növbəti/ }) as HTMLButtonElement).disabled, true);
  fill(stage); proceed(stage);
  const retry = view.getByRole('dialog');
  const target = ui.within(retry).getByText(/^\d{6}$/).textContent!;
  for (const digit of target) ui.fireEvent.click(ui.within(retry).getByRole('button', { name: digit }));
  await ui.waitFor(() => assert.ok(!view.queryByRole('dialog')), { timeout: 2200 });
  if (stage === 'project') assert.ok(view.getByRole('heading', { name: 'Ödəniş üsulu seçimi' }));
  if (stage === 'payment') assert.ok(view.getByRole('heading', { name: 'Mənzil seçimi üsulu' }));
  if (stage === 'method') assert.ok(view.getByRole('heading', { name: 'Ünvan üzrə mənzil seçimi' }));
  if (stage === 'search') assert.ok(view.getByRole('button', { name: 'Mənzili seç və turu bitir' }));
});
