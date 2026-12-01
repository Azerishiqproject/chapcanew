import test from 'node:test';
import assert from 'node:assert/strict';
import { addressOptions, apartmentPrice, changeAddress, emptyAddress, findApartment, projectFor, salesCatalog } from '../src/lib/sales-catalog';
import { captchaPlan, SalesClock } from '../src/lib/sales-flow';
import { fetchBuilding } from '../src/lib/server/sales-catalog';
import { sessionFields } from '../src/lib/server/data';

const sample = { projectId: '300016', building: '2', entrance: '307', floor: '5', apartment: '3' };
test('Published Lankaran address matches the reference and has only residential floors', () => {
  assert.deepEqual(findApartment(sample), { ...sample, floorCount: 9, rooms: 4, internalArea: 114.6, externalArea: 135.6 });
  assert.deepEqual(addressOptions(sample), { buildings: ['1', '2', '3', '4', '5'], entrances: ['305', '307'], floors: ['2', '3', '4', '5', '6', '7', '8', '9'], apartments: ['1', '2', '3'] });
  assert.equal(findApartment({ ...sample, floor: '1' }), null);
  assert.equal(findApartment({ ...sample, entrance: '1' }), null);
  assert.equal(findApartment({ ...sample, apartment: '48' }), null);
});
test('Each parent change clears dependent address values, preserving ancestors', () => {
  assert.deepEqual(changeAddress(sample, 'building', '3'), { ...sample, building: '3', entrance: '', floor: '', apartment: '' });
  assert.deepEqual(changeAddress(sample, 'entrance', '305'), { ...sample, entrance: '305', floor: '', apartment: '' });
  assert.deepEqual(changeAddress(sample, 'floor', '9'), { ...sample, floor: '9', apartment: '' });
  assert.deepEqual(changeAddress(sample, 'projectId', '1'), { ...emptyAddress, projectId: '1' });
});
test('Every cached address resolves to its source record, with no duplicate building IDs', () => {
  for (const project of salesCatalog.projects) {
    assert.equal(new Set(project.buildings.map(b => b.number)).size, project.buildings.length);
    for (const building of project.buildings) for (const layout of building.layouts) for (const floor of layout.floors) for (const unit of layout.units) {
      assert.ok(unit.length === 5 || unit.length === 6);
      assert.equal(typeof unit[0], 'string'); assert.equal(typeof unit[1], 'string');
      assert.ok(unit.slice(2).every(value => typeof value === 'number' && Number.isFinite(value)));
      const address = { projectId: project.id, building: building.number, entrance: unit[0], floor: String(floor), apartment: unit[1] };
      const result = findApartment(address)!;
      assert.deepEqual([result.rooms, result.internalArea, result.externalArea], unit.slice(2, 5));
      assert.equal(result.price, unit[5]);
      assert.ok(floor <= building.floorCount);
      assert.ok(Number(unit[0]) > 0 && Number(unit[1]) > 0, 'Placeholder zero addresses must never be selectable');
    }
  }
});
test('Bineqedi offers exactly the 839 sale-list apartments, preserving actual floor-dependent gaps and prices', async () => {
  const project = projectFor('300019')!;
  assert.equal(project.saleList?.totalApartments, 839);
  assert.deepEqual(addressOptions({ ...emptyAddress, projectId: project.id }).buildings, ['1', '2', '5', '8', '9', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28']);
  const addresses = new Set<string>();
  for (const building of project.buildings) for (const layout of building.layouts) for (const floor of layout.floors) for (const unit of layout.units) {
    const address = { projectId: project.id, building: building.number, entrance: unit[0], floor: String(floor), apartment: unit[1] };
    const key = JSON.stringify(address);
    assert.equal(addresses.has(key), false, 'A PDF address must occur only once'); addresses.add(key);
    assert.ok(findApartment(address)!.price! > 0);
    assert.ok(addressOptions(address).apartments.includes(unit[1]));
  }
  assert.equal(addresses.size, 839);
  const partial = { projectId: project.id, building: '5', entrance: '17', floor: '6', apartment: '2' };
  assert.deepEqual(addressOptions(partial).floors, ['6', '7', '8', '11', '12']);
  assert.deepEqual(addressOptions(partial).apartments, ['2', '3']);
  assert.deepEqual(addressOptions({ ...partial, floor: '11' }).apartments, ['2', '3', '4']);
  assert.deepEqual(addressOptions({ ...partial, floor: '12' }).apartments, ['1', '2', '3', '4']);
  for (const address of [{ ...partial, floor: '9' }, { ...partial, apartment: '1' }, { ...partial, building: '3' }]) assert.equal(findApartment(address), null);
  assert.deepEqual(findApartment(partial), { ...partial, rooms: 3, internalArea: 76.7, externalArea: 91.2, floorCount: 12, price: 103545 });
  const first = { projectId: project.id, building: '1', entrance: '3', floor: '2', apartment: '1' };
  assert.deepEqual(findApartment(first), { ...first, rooms: 5, internalArea: 156.5, externalArea: 184.2, floorCount: 9, price: 211275 });
  const last = { projectId: project.id, building: '28', entrance: '20', floor: '9', apartment: '3' };
  assert.deepEqual(findApartment(last), { ...last, rooms: 4, internalArea: 99, externalArea: 119.5, floorCount: 9, price: 133650 });
  assert.equal(apartmentPrice(findApartment(first)!.price), '211 275');
  assert.equal(apartmentPrice(findApartment(sample)!.price), 'XXXXX');
  let requests = 0;
  const reader = async () => { requests++; throw new Error('A sale list must not be expanded from architectural plans'); };
  assert.equal(await fetchBuilding(project.id, '5', reader, true), project.buildings.find(b => b.number === '5'));
  await assert.rejects(fetchBuilding(project.id, '3', reader), /Bina tapılmadı/);
  assert.equal(requests, 0);
});
test('Shirvan offers only its 201 listed apartments and exact entrance-specific floors and prices', async () => {
  const project = projectFor('300015')!;
  assert.equal(project.saleList?.totalApartments, 201);
  assert.equal(project.saleList?.buildingCount, 17);
  assert.deepEqual(addressOptions({ ...emptyAddress, projectId: project.id }).buildings, ['5', '6', '7', '8', '9', '11', '12', '16', '17', '18', '19', '20', '21', '22', '23', '24', '25']);
  const addresses = new Set<string>();
  for (const building of project.buildings) for (const layout of building.layouts) for (const floor of layout.floors) for (const unit of layout.units) {
    const address = { projectId: project.id, building: building.number, entrance: unit[0], floor: String(floor), apartment: unit[1] };
    const key = JSON.stringify(address);
    assert.equal(addresses.has(key), false); addresses.add(key);
    assert.ok(findApartment(address)!.price! > 0);
  }
  assert.equal(addresses.size, 201);
  const first = { projectId: project.id, building: '5', entrance: '31', floor: '2', apartment: '1' };
  assert.deepEqual(findApartment(first), { ...first, floorCount: 9, rooms: 4, internalArea: 98.7, externalArea: 120.9, price: 93765 });
  assert.deepEqual(addressOptions(first).floors, ['2', '3', '4', '5']);
  assert.deepEqual(addressOptions(first).apartments, ['1']);
  assert.deepEqual(addressOptions({ ...first, entrance: '33', floor: '1' }).floors, ['1', '6', '7']);
  assert.deepEqual(addressOptions({ ...first, entrance: '33', floor: '1' }).apartments, ['1', '3']);
  const separate = { projectId: project.id, building: '6', entrance: '37', floor: '2', apartment: '2' };
  assert.deepEqual(addressOptions(separate).floors, ['2', '7', '9']);
  assert.deepEqual(findApartment(separate), { ...separate, floorCount: 9, rooms: 2, internalArea: 57.7, externalArea: 71.2, price: 54815 });
  const last = { projectId: project.id, building: '25', entrance: '101', floor: '7', apartment: '3' };
  assert.deepEqual(findApartment(last), { ...last, floorCount: 9, rooms: 4, internalArea: 98.7, externalArea: 120.9, price: 93765 });
  assert.equal(apartmentPrice(findApartment(first)!.price), '93 765');
  for (const invalid of [{ ...first, floor: '1' }, { ...first, apartment: '2' }, { ...first, building: '1' }, { ...separate, floor: '3' }]) assert.equal(findApartment(invalid), null);
  let requests = 0;
  const source = project.buildings.find(b => b.number === '5');
  assert.equal(await fetchBuilding(project.id, '5', async () => { requests++; throw new Error('Sale list must remain local'); }, true), source);
  await assert.rejects(fetchBuilding(project.id, '1'), /Bina tapılmadı/);
  assert.equal(requests, 0);
});
test('Every selectable demo building is ready locally; empty official plans are not offered', async () => {
  let requests = 0;
  for (const project of salesCatalog.projects) for (const building of project.buildings) {
    assert.equal(building.complete, true, `${project.name} / ${building.number} is not ready locally`);
    assert.equal(addressOptions({ ...emptyAddress, projectId: project.id }).buildings.includes(building.number), building.layouts.length > 0);
    const loaded = await fetchBuilding(project.id, building.number, async () => { requests++; throw new Error('Demo must not wait for external catalogue'); });
    assert.equal(loaded, building);
    const address = { ...emptyAddress, projectId: project.id, building: building.number };
    assert.equal(addressOptions(address).entrances.length > 0, building.layouts.length > 0);
  }
  assert.equal(requests, 0);
});
test('Official loader groups identical floor plans and merges all building sectors without inventing units', async () => {
  const source = projectFor('300016')!.buildings.find(b => b.number === '1')!;
  const paths: string[] = [];
  const result = await fetchBuilding('300016', '1', async path => {
    paths.push(path);
    if (path.startsWith('/getSectorFloors/')) return { floors: [{ id: 100, floor_number: 2, sector_floor_plan_id: 90 }, { id: 101, floor_number: 3, sector_floor_plan_id: 90 }] };
    return { apartments: [{ entrance_number: 319, apartment_number: 1, count_of_rooms: 3, internal_size: 80, external_size: 90 }] };
  }, true);
  assert.equal(paths.length, source.sectors.length * 2);
  assert.equal(result.complete, true);
  assert.equal(findApartment({ projectId: '300016', building: '1', entrance: '319', floor: '3', apartment: '1' }, result)?.rooms, 3);
  await assert.rejects(fetchBuilding('300016', '../../fake'), /Bina tapılmadı/);
  await assert.rejects(fetchBuilding('300016', '1', async () => ({}), true), /Invalid floor list/);
});
test('Stage timing includes returning to choices and stops exactly once', () => {
  let at = 0; const clock = new SalesClock(() => at);
  at = 5000; clock.enter(2); at = 8000; clock.enter(1); at = 10000; clock.enter(2); at = 14000;
  assert.deepEqual(clock.finish(), { step1Duration: 7, step2Duration: 7 });
  at = 30000; clock.enter(1); assert.deepEqual(clock.finish(), { step1Duration: 7, step2Duration: 7 });
});
test('CAPTCHA settings retain total/type selection and spread multi-challenge runs across distinct screens', () => {
  assert.deepEqual(captchaPlan(false, 5, ['number']), []);
  assert.equal(captchaPlan(true, 1, ['number']).length, 1);
  for (const random of [() => 0, () => .999]) for (const count of [2, 3, 4, 5]) {
    const plan = captchaPlan(true, count, ['number', 'text'], random);
    assert.equal(plan.length, count); assert.equal(new Set(plan.map(p => p.stage)).size, Math.min(count, 4));
    for (let i = 1; i < plan.length; i++) assert.notEqual(plan[i].type, plan[i - 1].type);
  }
});
test('Sales session metadata survives validation while legacy sessions remain valid', () => {
  const base = { startTime: { $timestamp: 1000 }, endTime: { $timestamp: 2000 }, totalDuration: 1000, totalDurationSeconds: 1, step1Duration: .5, step2Duration: .5, captchaDuration: 0, correctCaptchas: 0, incorrectCaptchas: 0, project: 'Lənkəran Yaşayış Kompleksi' };
  assert.equal(sessionFields('sales', base).selection, undefined);
  const selection = { ...findApartment(sample)!, paymentMethod: 'own', method: 'address', catalogVersion: salesCatalog.version };
  assert.deepEqual(sessionFields('sales', { ...base, selection }).selection, selection);
  const priced = { ...selection, ...findApartment({ projectId: '300019', building: '5', entrance: '17', floor: '6', apartment: '2' })! };
  assert.deepEqual(sessionFields('sales', { ...base, selection: priced }).selection, priced);
  assert.throws(() => sessionFields('sales', { ...base, selection: { ...selection, method: 'invalid' } }));
});
