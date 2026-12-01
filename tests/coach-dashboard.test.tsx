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
  for (const count of [2, 3, 4]) { ui.fireEvent.click(view.getByRole('button', { name: new RegExp(`^${count} CAPTCHA`) })); assert.ok(view.getAllByText(new RegExp(`${count} CAPTCHA ·`)).length >= 1); }
  assert.equal((view.getByLabelText('Minimum tur') as HTMLSelectElement).disabled, true);
  ui.fireEvent.change(view.getByLabelText('Sıralama şəraiti'), { target: { value: 'auto' } });
  ui.fireEvent.change(view.getByLabelText('Minimum tur'), { target: { value: '5' } });
  assert.equal(view.getAllByText(/Veri az/).length, 2); assert.equal(reads, 2);
  assert.equal(view.getByRole('button', { name: 'Ətraflı analiz və hər turun qeydləri' }).getAttribute('aria-expanded'), 'false');
});

test('Sales initially opens the count with actual activity and shows all four-CAPTCHA players across random scenarios', async context => {
  const sales = ['Ali', 'Veli'].flatMap(name => Array.from({ length: 4 }, (_, i) => normalizeCaptchaRun(`${name}-${i}`, 'sales', { email: `${name}@example.com`, project: `Layihə ${i}`, startTime: Date.now(), status: 'completed', metricsVersion: 2, totalDuration: 20000, captchaConfig: { plan: Array.from({ length: 4 }, () => ({ type: 'number' })) }, captchaQuestions: Array.from({ length: 4 }, (_, index) => ({ index, type: 'number', activeMs: 1000, attempts: 1, incorrect: 0, completed: true, conditions: ['standard:6'] })) }, name)));
  sales[0].questions[0].conditions = ['full:8', 'year:4'];
  context.mock.method(globalThis, 'fetch', async (url: string) => Response.json({ runs: url.includes('coach/aim') ? [] : sales, generatedAt: Date.now() }));
  const view = ui.render(<CoachDashboard initial="sales" />);
  await ui.waitFor(() => assert.ok(view.queryByText('4 CAPTCHA · bütün turların icmalı')));
  assert.equal(view.getByRole('button', { name: /^4 CAPTCHA/ }).getAttribute('aria-pressed'), 'true');
  assert.equal((view.getByLabelText('Sıralama şəraiti') as HTMLSelectElement).value, 'all');
  assert.ok(view.getByRole('link', { name: 'Ali' })); assert.ok(view.getByRole('link', { name: 'Veli' }));
  assert.ok(view.getByText(/8 tamamlanan turdan 8 turun aktiv həll ölçümü var/));
  assert.equal(view.getAllByText('İcmal').length, 2);
  ui.fireEvent.click(view.getByRole('button', { name: 'Ətraflı analiz və hər turun qeydləri' }));
  assert.equal((view.getByLabelText('Tur CAPTCHA sayı') as HTMLSelectElement).value, '4');
  assert.equal((view.getByLabelText('Analitika tur vəziyyəti') as HTMLSelectElement).value, 'all');
});

test('One Baku date/time range filters counts, rankings and detailed reports across categories', async context => {
  const early = Date.parse('2026-12-01T10:00:00+04:00'), late = Date.parse('2026-12-01T12:00:00+04:00');
  const aim = ['Ali', 'Veli'].flatMap(name => Array.from({ length: 3 }, (_, i) => ({ id: name + i, email: `${name}@example.com`, name, hits: 100, misses: 0, durationMs: 10000, status: 'completed', eligible: true, group: 'same', groupLabel: 'Direct Aim', startMs: name === 'Ali' ? early : late })));
  const runs = ['sales', 'training'].flatMap(source => ['Ali', 'Veli'].map(name => normalizeCaptchaRun(`${source}-${name}`, source as 'sales' | 'training', { email: `${name}@example.com`, startTime: name === 'Ali' ? early : late, status: 'completed', metricsVersion: 2, totalDuration: 20000, ...(source === 'sales' ? { captchaConfig: { plan: [{ type: 'number' }, { type: 'number' }] } } : { plan: ['number', 'number'] }), captchaQuestions: [0, 1].map(index => ({ index, type: 'number', activeMs: 2000, attempts: 1, incorrect: 0, completed: true, conditions: ['standard:6'] })) }, name)));
  let reads = 0; context.mock.method(globalThis, 'fetch', async (url: string) => { reads++; return Response.json({ runs: url.includes('coach/aim') ? aim : runs, generatedAt: Date.now() }); });
  const view = ui.render(<CoachDashboard initial="sales" />);
  await ui.waitFor(() => assert.ok(view.queryByRole('link', { name: 'Ali' })));
  ui.fireEvent.change(view.getByLabelText('Analiz başlanğıcı'), { target: { value: '2026-12-01T11:00' } });
  ui.fireEvent.change(view.getByLabelText('Analiz bitişi'), { target: { value: '2026-12-01T13:00' } });
  assert.equal(view.queryByRole('link', { name: 'Ali' }), null); assert.ok(view.getByRole('link', { name: 'Veli' }));
  assert.ok(view.getByRole('button', { name: /^2 CAPTCHA · 1 tur/ }));
  ui.fireEvent.click(view.getByRole('button', { name: 'Ətraflı analiz və hər turun qeydləri' }));
  ui.fireEvent.click(view.getByRole('button', { name: /Tur və CAPTCHA detalları/ }));
  assert.ok(view.getByRole('button', { name: /Veli.*Satış demosu/ })); assert.equal(view.queryByRole('button', { name: /Ali.*Satış demosu/ }), null);
  ui.fireEvent.click(view.getByRole('button', { name: /CAPTCHA təlimi/ }));
  assert.ok(view.getByText(/2 ölçülən həll/));
  ui.fireEvent.click(view.getByRole('button', { name: /Tur və CAPTCHA detalları/ }));
  assert.ok(view.getByRole('button', { name: /Veli.*Antrenman/ })); assert.equal(view.queryByRole('button', { name: /Ali.*Antrenman/ }), null);
  ui.fireEvent.click(view.getByRole('button', { name: /^AIM/ }));
  assert.equal(view.queryByRole('link', { name: 'Ali' }), null); assert.ok(view.getByRole('link', { name: 'Veli' }));
  ui.fireEvent.click(view.getByRole('button', { name: 'Bütün tarixlər' }));
  assert.ok(view.getByRole('link', { name: 'Ali' })); assert.equal(reads, 2);
});

test('Coach can filter waited and immediate sales runs with the same scope in detailed analytics', async context => {
  const sales = ['Gözləyən', 'Gözləməyən'].map((name, i) => normalizeCaptchaRun(name, 'sales', { email: `${i}@example.com`, project: 'Binəqədi', startTime: Date.now(), status: 'completed', metricsVersion: 2, totalDuration: i ? 5000 : 25000, captchaConfig: { stepWaitSeconds: i ? 0 : 5, plan: [{ type: 'number' }] }, captchaQuestions: [{ index: 0, type: 'number', activeMs: 1000, attempts: 1, incorrect: 0, completed: true, conditions: ['standard:6'] }] }, name));
  context.mock.method(globalThis, 'fetch', async (url: string) => Response.json({ runs: url.includes('coach/aim') ? [] : sales, generatedAt: Date.now() }));
  const view = ui.render(<CoachDashboard initial="sales" />);
  await ui.waitFor(() => assert.ok(view.queryByRole('link', { name: 'Gözləyən' })));
  ui.fireEvent.change(view.getByLabelText('Analiz gözləmə rejimi'), { target: { value: '0' } });
  assert.equal(view.queryByRole('link', { name: 'Gözləyən' }), null); assert.ok(view.getByRole('link', { name: 'Gözləməyən' }));
  ui.fireEvent.click(view.getByRole('button', { name: 'Ətraflı analiz və hər turun qeydləri' }));
  ui.fireEvent.click(view.getByRole('button', { name: /Tur və CAPTCHA detalları/ }));
  assert.ok(view.getByRole('button', { name: /Gözləməyən.*Satış demosu/ })); assert.equal(view.queryByRole('button', { name: /Gözləyən.*Satış demosu/ }), null);
  assert.equal(view.getAllByLabelText('Analiz gözləmə rejimi').length, 1);
  ui.fireEvent.change(view.getByLabelText('Analiz gözləmə rejimi'), { target: { value: '5' } });
  assert.ok(view.getByRole('link', { name: 'Gözləyən' })); assert.equal(view.queryByRole('link', { name: 'Gözləməyən' }), null);
});
