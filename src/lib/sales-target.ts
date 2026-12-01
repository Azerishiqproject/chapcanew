import { emptyAddress, findApartment, type SalesAddress } from './sales-catalog';

const fields = Object.keys(emptyAddress) as (keyof SalesAddress)[];
export function normalizeTargetHome(target?: SalesAddress | null): SalesAddress | null {
  if (target == null) return null;
  return Object.fromEntries(fields.map(field => {
    const value = typeof target[field] === 'string' ? target[field].trim() : '';
    return [field, /^\d+$/.test(value) ? value.replace(/^0+(?=\d)/, '') : value];
  })) as unknown as SalesAddress;
}
export function targetHomeErrors(target?: SalesAddress | null): string[] {
  if (target == null) return [];
  const normalized = normalizeTargetHome(target)!;
  if (fields.some(field => !/^\d{1,8}$/.test(normalized[field]))) return ['Hədəf mənzilin layihə, bina, giriş, mərtəbə və mənzil nömrələrini tam daxil edin.'];
  return findApartment(normalized) ? [] : ['Hədəf mənzil satış siyahısında tapılmadı. Ünvanı yoxlayın.'];
}
export function matchesTargetHome(address: SalesAddress, target?: SalesAddress | null) {
  if (target == null) return true;
  const expected = normalizeTargetHome(target)!, actual = normalizeTargetHome(address)!;
  return fields.every(field => expected[field] === actual[field]);
}
