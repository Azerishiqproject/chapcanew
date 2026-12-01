import test, { before, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { StrictMode } from 'react';
import CaptchaTrainer from '../src/components/training/CaptchaTrainer';
import { defaultCaptchaSettings } from '../src/lib/captcha-config';
import { ChapcaTracker } from '../src/lib/chapca-tracker';

let ui: typeof import('@testing-library/react');
before(async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost', pretendToBeVisual: true });
  Object.assign(globalThis, { window: dom.window, self: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, HTMLElement: dom.window.HTMLElement, MutationObserver: dom.window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
  ui = await import('@testing-library/react');
});
afterEach(() => { ui.cleanup(); localStorage.clear(); });
const user = { uid: 'training-test-user', email: 'training@example.com' };
const props = { user, onHome() {}, onProfile() {}, async onLogout() {} };
async function loaded(view: ReturnType<typeof ui.render>) { await ui.waitFor(() => assert.ok(!view.queryByText('Məşq ayarların yüklənir…'), 'settings still loading')); }

test('Actual training has 2/5 presets, repetitions, answer validation and saves an aborted real plan', async context => {
  const config = defaultCaptchaSettings(); config.enabled = false;
  const writes: Record<string, unknown>[] = [];
  context.mock.method(globalThis, 'fetch', async (_url: unknown, init?: RequestInit) => {
    if (init?.method === 'POST') { writes.push(JSON.parse(init.body as string)); return Response.json({ id: 'saved' }); }
    return Response.json({ settings: config });
  });
  const view = ui.render(<CaptchaTrainer {...props} />); await loaded(view);
  ui.fireEvent.click(view.getByRole('button', { name: 'Tam məşq · 5 CAPTCHA' }));
  assert.ok(view.getByRole('button', { name: 'Məşqə başla · 5 CAPTCHA' }));
  ui.fireEvent.change(view.getByLabelText('Doğum tarixi CAPTCHA cavabı'), { target: { value: '31/02/2000' } });
  assert.equal((view.getByRole('button', { name: 'Məşqə başla · 5 CAPTCHA' }) as HTMLButtonElement).disabled, true);
  ui.fireEvent.click(view.getByRole('button', { name: 'Qısa tur · 2 CAPTCHA' }));
  ui.fireEvent.click(view.getByRole('button', { name: 'Rəqəm sayını artır' }));
  ui.fireEvent.click(view.getByRole('button', { name: 'Məşqə başla · 3 CAPTCHA' }));
  assert.ok(view.getByText('CAPTCHA 1 / 3'));
  ui.fireEvent.click(view.getByRole('button', { name: 'Turu bitir' }));
  await ui.waitFor(() => assert.match(view.getByRole('status').textContent!, /yadda saxlanıldı/));
  assert.equal(writes.length, 1); assert.deepEqual(writes[0].plan, ['number', 'number', 'text']);
  assert.equal(writes[0].status, 'aborted'); assert.equal(writes[0].metricsVersion, 2);
  assert.equal(localStorage.length, 0); assert.equal(JSON.stringify(writes).includes('dateConfig'), false);
});
test('Personal training completes once, strips answers and retries the immutable result after a network failure', async context => {
  const config = defaultCaptchaSettings(); config.allowedTypes = ['fin', 'religion', 'favoriteCar'];
  config.personalConfig = { fin: 'AB12CD3', religion: 'private-religion', favoriteCar: 'private-car' };
  const writes: Record<string, unknown>[] = []; let fail = true;
  context.mock.method(globalThis, 'fetch', async (_url: unknown, init?: RequestInit) => {
    if (init?.method === 'POST') { writes.push(JSON.parse(init.body as string)); return fail ? Response.json({ error: 'offline' }, { status: 503 }) : Response.json({ id: 'saved' }); }
    return Response.json({ settings: config });
  });
  const view = ui.render(<CaptchaTrainer {...props} />); await loaded(view);
  ui.fireEvent.click(view.getByRole('button', { name: 'Məşqə başla · 3 CAPTCHA' }));
  for (const answer of Object.values(config.personalConfig)) {
    const input = view.getByRole('textbox'); ui.fireEvent.change(input, { target: { value: answer } });
    ui.fireEvent.click(view.getByRole('button', { name: 'Təsdiqlə' }));
  }
  await ui.waitFor(() => assert.match(view.getByRole('alert').textContent!, /offline/));
  assert.ok(view.getByText('3 CAPTCHA planlandı · 3 həll edildi · 0 səhv cəhd'));
  assert.equal(writes.length, 1); assert.equal(localStorage.length, 1);
  for (const secret of Object.values(config.personalConfig)) assert.equal(JSON.stringify(writes).includes(secret), false);
  assert.deepEqual((writes[0].chapcas as { type: string }[]).map(a => a.type), ['fin', 'religion', 'favoriteCar']);
  fail = false; ui.fireEvent.click(view.getByRole('button', { name: 'Yenidən saxla' }));
  await ui.waitFor(() => assert.match(view.getByRole('status').textContent!, /yadda saxlanıldı/));
  assert.deepEqual(writes[1], writes[0]); assert.equal(localStorage.length, 0);
});
test('Date training uses the same neutral heading for today and birthdate, leaving the question to identify the target', async context => {
  let type: 'date' | 'birthdate' = 'date';
  context.mock.method(globalThis, 'fetch', async (_url: unknown, init?: RequestInit) => {
    if (init?.method === 'POST') return Response.json({ id: 'saved' });
    return Response.json({ settings: { ...defaultCaptchaSettings(), allowedTypes: [type] } });
  });
  for (type of ['date', 'birthdate'] as const) {
    const view = ui.render(<CaptchaTrainer {...props} />); await loaded(view);
    ui.fireEvent.click(view.getByRole('button', { name: 'Məşqə başla · 1 CAPTCHA' }));
    assert.ok(view.getByRole('heading', { name: 'Tarix tapşırığı', exact: true }));
    assert.match(view.getByRole('heading', { level: 3 }).textContent!, type === 'date' ? /bugünkü tarixi/ : /doğum tarixinizi/);
    ui.fireEvent.click(view.getByRole('button', { name: 'Turu bitir' }));
    await ui.waitFor(() => assert.match(view.getByRole('status').textContent!, /yadda saxlanıldı/));
    view.unmount();
  }
});
test('Pending outbox is scoped to account and run and survives strict-mode remount without duplicate or cross-user submissions', async context => {
  let at = 100; const tracker = new ChapcaTracker(['number'], 'sequential', () => at, 'training-recovery-0001');
  tracker.ready(0, { variant: 'standard', inputLength: 6 }); at = 200; tracker.answer(0, true);
  const run = tracker.finish('completed')!; const own = `chapca_training_pending_${user.uid}_${run.clientRunId}`, other = `chapca_training_pending_other_${run.clientRunId}`;
  localStorage.setItem(own, JSON.stringify(run)); localStorage.setItem(other, JSON.stringify(run));
  let writes = 0;
  context.mock.method(globalThis, 'fetch', async (_url: unknown, init?: RequestInit) => { if (init?.method === 'POST') { writes++; return Response.json({ id: 'saved' }); } return Response.json({ settings: null }); });
  const view = ui.render(<StrictMode><CaptchaTrainer {...props} /></StrictMode>);
  await ui.waitFor(() => assert.match(view.getByRole('status').textContent!, /yadda saxlanıldı/));
  assert.equal(writes, 1); assert.equal(localStorage.getItem(own), null); assert.ok(localStorage.getItem(other));
  assert.ok(view.getByText('1 CAPTCHA planlandı · 1 həll edildi · 0 səhv cəhd'));
});
