import test, { before, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import CoachDashboard from '../src/components/analytics/CoachDashboard';
import { normalizeCaptchaRun } from '../src/lib/captcha-analytics';
let ui: typeof import('@testing-library/react');
before(async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost' });
  Object.assign(globalThis, { window: dom.window, self: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, MutationObserver: dom.window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true }); ui = await import('@testing-library/react');
});
afterEach(() => ui.cleanup());
test('Coach can switch AIM average/peak and 2/3/4 demo categories without repeated database reads', async context => {
  const aim = ['Ali', 'Veli'].flatMap(name => Array.from({ length: 3 }, (_, i) => ({ id: name + i, email: `${name}@example.com`, name, hits: name === 'Ali' ? 100 : i === 2 ? 160 : 60, misses: 0, durationMs: 10000, status: 'completed', eligible: true, group: 'same', groupLabel: 'Direct Aim', startMs: Date.now() })));
  const sales = [2, 3, 4].flatMap(count => ['Ali', 'Veli'].flatMap(name => Array.from({ length: 3 }, (_, i) => normalizeCaptchaRun(`${name}-${count}-${i}`, 'sales', { email: `${name}@example.com`, project: 'Lənkəran', startTime: Date.now(), status: 'completed', metricsVersion: 2, totalDuration: (name === 'Ali' ? 20 : 30) * 1000, captchaConfig: { plan: Array.from({ length: count }, () => ({ type: 'number' })) }, captchaQuestions: Array.from({ length: count }, (_, index) => ({ index, type: 'number', activeMs: 1000, attempts: 1, incorrect: 0, completed: true, conditions: ['standard:6'] })) }, name))));
  let reads = 0; context.mock.method(globalThis, 'fetch', async (url: string) => { reads++; return Response.json({ runs: url.includes('coach/aim') ? aim : sales, generatedAt: Date.now() }); });
  const view = ui.render(<CoachDashboard />);
  await ui.waitFor(() => assert.ok(view.queryByText('Ali bu meyarda 1-ci yerdədir. 2 oyunçu minimum tur həddini keçir.')));
  ui.fireEvent.change(view.getByLabelText('AIM sıralama meyarı'), { target: { value: 'best' } });
  assert.ok(view.getByText('Veli bu meyarda 1-ci yerdədir. 2 oyunçu minimum tur həddini keçir.'));
  ui.fireEvent.click(view.getByRole('button', { name: /Satış demosu/ }));
  for (const count of [2, 3, 4]) { ui.fireEvent.click(view.getByRole('button', { name: `${count} CAPTCHA` })); assert.ok(view.getAllByText(new RegExp(`${count} CAPTCHA ·`)).length >= 1); }
  ui.fireEvent.change(view.getByLabelText('Minimum tur'), { target: { value: '5' } });
  assert.equal(view.getAllByText(/Veri az/).length, 2); assert.equal(reads, 2);
  assert.equal(view.getByRole('button', { name: 'Ətraflı analiz və hər turun qeydləri' }).getAttribute('aria-expanded'), 'false');
});
