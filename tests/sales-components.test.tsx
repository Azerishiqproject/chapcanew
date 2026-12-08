import DeleteRunButton from '../src/components/DeleteRunButton';
import DailyDemoCounter from '../src/components/sales/DailyDemoCounter';
import { dailySalesWindow } from '../src/lib/daily-sales';
import test, { before, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import SalesAddressFields from '../src/components/sales/SalesAddressFields';
import SalesAnalyticsPanel from '../src/components/SalesAnalyticsPanel';
import { addressOptions, changeAddress, emptyAddress, salesCatalog, type SalesAddress } from '../src/lib/sales-catalog';
import { summarizeSalesSessions } from '../src/lib/sales-analytics';
import { useStepCountdown } from '../src/components/sales/useStepCountdown';
import SalesElimination from '../src/components/sales/SalesElimination';
let ui: typeof import('@testing-library/react');
before(async () => { const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost' }); Object.assign(globalThis, { window: dom.window, self: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, MutationObserver: dom.window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true }); Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true }); ui = await import('@testing-library/react'); });
afterEach(() => ui.cleanup());
test('A rejected home shows the elimination reason and both addresses with only a new-run action', () => {
  const target = { projectId: '300019', building: '22', entrance: '37', floor: '3', apartment: '3' };
  let restarted = 0;
  const view = ui.render(<SalesElimination target={target} searched={{ ...target, apartment: '2' }} onRestart={() => { restarted++; }} />);
  assert.ok(view.getByRole('heading', { name: 'Yanlış mənzil axtardınız' }));
  assert.match(view.getByRole('alert').textContent!, /Yarışdan kənarlaşdırıldınız/);
  assert.ok(view.getByText(/Mənzil 2$/)); assert.ok(view.getByText(/Mənzil 3$/));
  assert.equal(view.queryByRole('button', { name: /Növbəti|Axtar/ }), null);
  ui.fireEvent.click(view.getByRole('button', { name: 'Yeni məşqə başla' })); assert.equal(restarted, 1);
});
test('Forward counts five seconds from each step entry, keeps running through selections and restarts on return', context => {
  context.mock.timers.enable({ apis: ['setInterval'] });
  let now = 0, advances = 0; context.mock.method(performance, 'now', () => now);
  function Forward({ step, selected }: { step: string | null; selected: boolean }) {
    const gate = useStepCountdown(step);
    return <button disabled={!step || !selected || gate.seconds > 0} onClick={() => { if (gate.canAdvance()) advances++; }}>Növbəti{gate.seconds ? ` (${gate.seconds})` : ''}</button>;
  }
  const view = ui.render(<Forward step={null} selected={false} />);
  const button = () => view.getByRole('button') as HTMLButtonElement;
  now = 20000; view.rerender(<Forward step="project" selected={true} />);
  assert.equal(button().textContent, 'Növbəti (5)'); assert.equal(button().disabled, true);
  ui.fireEvent.click(button()); assert.equal(advances, 0);
  for (const second of [1, 2, 3, 4]) {
    now = 20000 + second * 1000; ui.act(() => context.mock.timers.tick(1000));
    assert.equal(button().textContent, `Növbəti (${5 - second})`);
    view.rerender(<Forward step="project" selected={second % 2 === 0} />);
    assert.equal(button().disabled, true);
  }
  now = 24999; ui.act(() => context.mock.timers.tick(999)); assert.equal(button().disabled, true);
  now = 25000; ui.act(() => context.mock.timers.tick(100)); assert.equal(button().disabled, false);
  ui.fireEvent.click(button()); assert.equal(advances, 1);
  for (const step of ['payment', 'method', 'search', 'project']) {
    view.rerender(<Forward step={step} selected={true} />);
    assert.equal(button().textContent, 'Növbəti (5)'); assert.equal(button().disabled, true);
    now += 5000; ui.act(() => context.mock.timers.tick(5000));
    assert.equal(button().disabled, false);
  }
  view.rerender(<Forward step="project" selected={false} />); assert.equal(button().disabled, true);
  view.rerender(<Forward step="project" selected={true} />); assert.equal(button().disabled, false);
});
test('Native selects retain the same nodes/options across unrelated updates and follow dependent choices', () => {
  const changes: unknown[] = [], focus: string[] = [], onChange = (field: string, value: string) => changes.push([field, value]), onFocus = (field: string) => focus.push(field);
  const props = { rowClassName: 'row', address: { ...emptyAddress, projectId: '300016', building: '2', entrance: '307', floor: '5', apartment: '3' }, loading: false, error: '', onChange, onFocus };
  const view = ui.render(<SalesAddressFields {...props} />), apartment = view.getByLabelText('Mənzil nömrəsi') as HTMLSelectElement;
  const options = [...apartment.options];
  for (let i = 0; i < 10; i++) view.rerender(<SalesAddressFields {...props} />);
  assert.equal(view.getByLabelText('Mənzil nömrəsi'), apartment); assert.deepEqual([...apartment.options], options);
  ui.fireEvent.focus(apartment); ui.fireEvent.change(apartment, { target: { value: '2' } });
  assert.deepEqual(focus, ['apartment']); assert.deepEqual(changes, [['apartment', '2']]);
  view.rerender(<SalesAddressFields {...props} address={{ ...props.address, entrance: '305', floor: '', apartment: '' }} />);
  assert.equal(apartment.disabled, true); assert.equal(apartment.value, ''); assert.equal((view.getByLabelText('Mərtəbə nömrəsi') as HTMLSelectElement).disabled, false);
});
test('Only unavailable dependent options wait; loading or errors never lock locally ready choices', () => {
  const address = { ...emptyAddress, projectId: '300016', building: '1' };
  const building = { number: '1', floorCount: 9, complete: false, sectors: [], layouts: [] };
  const props = { rowClassName: 'row', address, building, loading: true, error: '', onChange() {}, onFocus() {} };
  const view = ui.render(<SalesAddressFields {...props} />);
  assert.equal((view.getByLabelText('Bina nömrəsi') as HTMLSelectElement).disabled, false);
  assert.equal((view.getByLabelText('Giriş nömrəsi') as HTMLSelectElement).disabled, true);
  assert.equal(view.getByLabelText('Giriş nömrəsi').getAttribute('aria-busy'), 'true');
  view.rerender(<SalesAddressFields {...props} loading={false} error="unavailable" />);
  assert.equal((view.getByLabelText('Bina nömrəsi') as HTMLSelectElement).disabled, false);
  // Even a pending or failed refresh cannot lock options that are already in the snapshot.
  const ready = { ...emptyAddress, projectId: '300016', building: '2', entrance: '307', floor: '5' };
  view.rerender(<SalesAddressFields {...props} building={undefined} address={ready} />);
  const entrance = view.getByLabelText('Giriş nömrəsi') as HTMLSelectElement;
  const options = [...entrance.options];
  for (const error of ['', 'unavailable']) {
    view.rerender(<SalesAddressFields {...props} building={undefined} address={ready} error={error} />);
    for (const label of ['Bina nömrəsi', 'Giriş nömrəsi', 'Mərtəbə nömrəsi', 'Mənzil nömrəsi']) assert.equal((view.getByLabelText(label) as HTMLSelectElement).disabled, false);
    assert.equal(view.getByLabelText('Giriş nömrəsi'), entrance);
    assert.deepEqual([...entrance.options], options);
  }
});
test('Bineqedi selectors offer only sale-list buildings and the listed apartments on each floor', () => {
  let address: SalesAddress = { ...emptyAddress, projectId: '300019' };
  const props = { rowClassName: 'row', loading: false, error: '', onChange(field: keyof SalesAddress, value: string) { address = changeAddress(address, field, value); }, onFocus() {} };
  const view = ui.render(<SalesAddressFields {...props} address={address} />);
  const values = (label: string) => [...(view.getByLabelText(label) as HTMLSelectElement).options].map(o => o.value).filter(Boolean);
  const choose = (label: string, value: string) => { ui.fireEvent.change(view.getByLabelText(label), { target: { value } }); view.rerender(<SalesAddressFields {...props} address={address} />); };
  assert.equal(values('Bina nömrəsi').length, 22); assert.equal(values('Bina nömrəsi').includes('3'), false);
  choose('Bina nömrəsi', '5'); choose('Giriş nömrəsi', '17');
  assert.deepEqual(values('Mərtəbə nömrəsi'), ['6', '7', '8', '11', '12']);
  choose('Mərtəbə nömrəsi', '6'); assert.deepEqual(values('Mənzil nömrəsi'), ['2', '3']);
  choose('Mənzil nömrəsi', '2'); choose('Mərtəbə nömrəsi', '11');
  assert.equal(address.apartment, ''); assert.deepEqual(values('Mənzil nömrəsi'), ['2', '3', '4']);
  choose('Mərtəbə nömrəsi', '12'); assert.deepEqual(values('Mənzil nömrəsi'), ['1', '2', '3', '4']);
});
test('All four address selectors become usable immediately in every demo building and clear dependent choices', () => {
  let address: SalesAddress = { ...emptyAddress };
  const onChange = (field: keyof SalesAddress, value: string) => { address = changeAddress(address, field, value); };
  const props = { rowClassName: 'row', loading: false, error: '', onChange, onFocus() {} };
  const view = ui.render(<SalesAddressFields {...props} address={address} />);
  for (const project of salesCatalog.projects) for (const building of project.buildings.filter(item => item.layouts.length > 0)) {
    address = { ...emptyAddress, projectId: project.id };
    view.rerender(<SalesAddressFields {...props} address={address} />);
    const choose = (label: string, value: string) => {
      const select = view.getByLabelText(label) as HTMLSelectElement;
      assert.equal(select.disabled, false, `${project.name} / ${building.number} / ${label}`);
      ui.fireEvent.change(select, { target: { value } });
      view.rerender(<SalesAddressFields {...props} address={address} />);
      assert.equal(select.value, value);
    };
    choose('Bina nömrəsi', building.number);
    choose('Giriş nömrəsi', addressOptions(address).entrances[0]);
    choose('Mərtəbə nömrəsi', addressOptions(address).floors[0]);
    choose('Mənzil nömrəsi', addressOptions(address).apartments[0]);
    choose('Bina nömrəsi', '');
    for (const label of ['Giriş nömrəsi', 'Mərtəbə nömrəsi', 'Mənzil nömrəsi']) {
      const select = view.getByLabelText(label) as HTMLSelectElement;
      assert.equal(select.disabled, true); assert.equal(select.value, '');
    }
  }
});
test('Admin shows all-history totals independent of displayed pages and reveals each run timeline', async context => {
  const stats = summarizeSalesSessions([{ totalDuration: 10000, step1Duration: 3, step2Duration: 7, captchaDuration: 1, correctCaptchas: 1, incorrectCaptchas: 1 }, { totalDuration: 20000, step1Duration: 5, step2Duration: 15, captchaDuration: 0, correctCaptchas: 0, incorrectCaptchas: 0 }, ...Array.from({ length: 23 }, () => ({ status: 'playing', schemaVersion: 2 }))]);
  const at = Date.now() - 10000;
  const session = { id: 'tracked-run', schemaVersion: 2, email: 'fixture@example.com', startTime: { $timestamp: at }, createdAt: { $timestamp: at }, endTime: { $timestamp: at + 10000 }, project: 'Lənkəran Yaşayış Kompleksi', status: 'completed', totalDuration: 10000, step1Duration: 3, step2Duration: 7, captchaDuration: 1, correctCaptchas: 1, incorrectCaptchas: 1, searches: 1, resets: 0, backCount: 0, selectionChanges: 7, eventCount: 2, address: { projectId: '300016', building: '2', entrance: '307', floor: '5', apartment: '3' } };
  const requests: string[] = [];
  context.mock.method(globalThis, 'fetch', async (input: string) => {
    requests.push(input);
    if (input.includes('captcha/analytics')) return Response.json({ runs: [], generatedAt: Date.now() });
    if (input.includes('sales/overview')) return Response.json(stats);
    if (input.includes('/events')) return Response.json(input.includes('cursor=') ? { events: [{ seq: 1, atMs: 10000, type: 'finish', reason: 'selected', stage: 'search' }], cursor: null, legacy: false } : { events: [{ seq: 0, atMs: 9000, type: 'search', found: true, stage: 'search' }], cursor: '00000003', legacy: false });
    return Response.json(input.includes('cursor=') ? { sessions: [{ ...session, id: 'legacy-run', schemaVersion: undefined, totalDuration: 20000 }, ...Array.from({ length: 4 }, (_, i) => ({ ...session, id: `later-${i}`, project: '', status: 'playing', totalDuration: 0 }))], lastDoc: null } : { sessions: [session, ...Array.from({ length: 19 }, (_, i) => ({ ...session, id: `open-${i}`, project: '', status: 'playing', totalDuration: 0 }))], lastDoc: 'page-two' });
  });
  const view = ui.render(<SalesAnalyticsPanel email="fixture@example.com" initialOverview={null} onOverviewChange={() => {}} />);
  await ui.waitFor(() => assert.ok(view.getByText('25')));
  assert.ok(view.getAllByText('10.00 san').length >= 2); assert.ok(view.getByText('23'));
  ui.fireEvent.click(view.getByRole('button', { name: /Lənkəran Yaşayış Kompleksi · Tamamlandı/ }));
  await ui.waitFor(() => assert.ok(view.getByText('Axtar: mənzil tapıldı')));
  assert.match(view.getByText(/Bina 2/).textContent!, /Giriş 307.*Mərtəbə 5.*Mənzil 3/);
  ui.fireEvent.click(view.getByRole('button', { name: 'Daha çox hadisə' }));
  await ui.waitFor(() => assert.ok(view.getByText('Mənzil seçildi')));
  ui.fireEvent.click(view.getByRole('button', { name: 'Daha çox tur' }));
  await ui.waitFor(() => assert.equal(view.getAllByRole('button', { name: /Lənkəran Yaşayış Kompleksi · Tamamlandı/ }).length, 2));
  assert.ok(view.getByText('25')); assert.ok(requests.some(path => path.includes('cursor=page-two')));
});

test('Disabling the step wait opens every selected step immediately and re-enabling restores five seconds', context => {
  context.mock.timers.enable({ apis: ['setInterval'] });
  let now = 10000;
  context.mock.method(performance, 'now', () => now);
  function Gate({ step, wait }: { step: string; wait: 0 | 5 }) { const gate = useStepCountdown(step, wait); return <button disabled={!gate.canAdvance()}>Növbəti ({gate.seconds})</button>; }
  const view = ui.render(<Gate step="project" wait={0} />);
  for (const step of ['project', 'payment', 'method', 'search', 'project']) { view.rerender(<Gate step={step} wait={0} />); assert.equal((view.getByRole('button') as HTMLButtonElement).disabled, false); assert.equal(view.getByRole('button').textContent, 'Növbəti (0)'); }
  view.rerender(<Gate step="project" wait={5} />); assert.equal((view.getByRole('button') as HTMLButtonElement).disabled, true);
  now += 5000; ui.act(() => context.mock.timers.tick(5000)); assert.equal((view.getByRole('button') as HTMLButtonElement).disabled, false);
});

test('Players can see and refresh their own daily demo count, with honest errors and retry', async context => {
  let reads = 0;
  context.mock.method(globalThis, 'fetch', async (path: string) => {
    assert.equal(path, '/api/sales/daily'); reads++;
    if (reads === 1) throw new Error('offline');
    const { day, end } = dailySalesWindow();
    return Response.json({ day, resetAt: end, started: reads === 2 ? 4 : 5, completed: 2, aborted: 1, inProgress: reads === 2 ? 1 : 2 });
  });
  const view = ui.render(<DailyDemoCounter />);
  await ui.waitFor(() => assert.ok(view.getByRole('alert')));
  assert.equal(view.queryByText('demo turu'), null);
  ui.fireEvent.click(view.getByRole('button', { name: 'Günlük demo sayını yenilə' }));
  await ui.waitFor(() => assert.ok(view.queryByText('4')));
  assert.equal(view.queryByRole('alert'), null); assert.equal(view.getByRole('group', { name: 'Oynanan demo sayı' }).textContent, 'Oynanan4'); assert.equal(view.queryByRole('heading'), null);
  assert.equal(view.getByRole('group', { name: 'Tamamlanan demo sayı' }).textContent, 'Tamamlanan2');
  assert.equal(view.getByRole('group', { name: 'Yarım qalan demo sayı' }).textContent, 'Yarım qalan2');
  ui.fireEvent.click(view.getByRole('button', { name: 'Günlük demo sayını yenilə' }));
  await ui.waitFor(() => assert.ok(view.queryByText('5')));
});
test('An open demo page clears yesterday and reloads the new daily count at Baku midnight', async context => {
  const beforeMidnight = Date.parse('2026-12-06T19:59:58Z');
  context.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: beforeMidnight });
  let reads = 0;
  context.mock.method(globalThis, 'fetch', async () => {
    reads++; const { day, end } = dailySalesWindow();
    return Response.json({ day, resetAt: end, started: reads === 1 ? 8 : 0, completed: reads === 1 ? 8 : 0, aborted: 0, inProgress: 0 });
  });
  let view!: ReturnType<typeof ui.render>;
  await ui.act(async () => { view = ui.render(<DailyDemoCounter />); });
  assert.equal(view.getByRole('group', { name: 'Oynanan demo sayı' }).textContent, 'Oynanan8');
  await ui.act(async () => { context.mock.timers.tick(2000); });
  assert.equal(reads, 2); assert.equal(view.getByRole('group', { name: 'Oynanan demo sayı' }).textContent, 'Oynanan0');
});

test('Daily counter polls every five minutes and limits duplicate focus reads', async context => {
  context.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: Date.parse('2026-12-08T08:00:00Z') });
  Object.defineProperty(document, 'hidden', { value: false, configurable: true });
  context.after(() => { Reflect.deleteProperty(document, 'hidden'); });
  let reads = 0;
  context.mock.method(globalThis, 'fetch', async () => { reads++; const { day, end } = dailySalesWindow(); return Response.json({ day, resetAt: end, started: 1, completed: 1, aborted: 0, inProgress: 0 }); });
  await ui.act(async () => { ui.render(<DailyDemoCounter />); });
  assert.equal(reads, 1);
  await ui.act(async () => { context.mock.timers.tick(60000); }); assert.equal(reads, 1);
  await ui.act(async () => { window.dispatchEvent(new window.Event('focus')); }); assert.equal(reads, 2);
  await ui.act(async () => { window.dispatchEvent(new window.Event('focus')); }); assert.equal(reads, 2);
  await ui.act(async () => { context.mock.timers.tick(240000); }); assert.equal(reads, 3);
  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  await ui.act(async () => { context.mock.timers.tick(300000); }); assert.equal(reads, 3);
});

test('Deleting a run requires confirmation, supports cancel and failure retry, and refreshes after success', async context => {
  const requests: { path: string; method: string }[] = []; let deleted = 0, fail = true;
  context.mock.method(globalThis, 'fetch', async (path: string, options: RequestInit) => {
    requests.push({ path, method: options.method! });
    return new Response(JSON.stringify(fail ? { error: 'Silinmədi' } : { ok: true }), { status: fail ? 500 : 200 });
  });
  const view = ui.render(<DeleteRunButton kind="sales" id="one-run" label="8 dekabr" onDeleted={() => { deleted++; }} />);
  ui.fireEvent.click(view.getByRole('button', { name: '8 dekabr — turu sil' }));
  assert.equal(requests.length, 0);
  ui.fireEvent.click(view.getByRole('button', { name: 'Ləğv et' }));
  assert.equal(requests.length, 0);
  ui.fireEvent.click(view.getByRole('button', { name: '8 dekabr — turu sil' }));
  ui.fireEvent.click(view.getByRole('button', { name: 'Təsdiqlə və sil' }));
  await ui.waitFor(() => assert.equal(view.getByRole('alert').textContent, 'Silinmədi'));
  assert.equal(deleted, 0);
  fail = false;
  ui.fireEvent.click(view.getByRole('button', { name: 'Təsdiqlə və sil' }));
  await ui.waitFor(() => assert.equal(deleted, 1));
  assert.deepEqual(requests, Array(2).fill({ path: '/api/sessions/sales/one-run', method: 'DELETE' }));
});
