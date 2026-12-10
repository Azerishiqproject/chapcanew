import { emptyAddress, type SalesAddress } from './sales-catalog';
import type { SalesCheckpoint } from './sales-flow';

export function resetSalesStep(phase: SalesCheckpoint, address: SalesAddress, payment: '' | 'own' | 'mortgage', method: boolean) {
  return {
    address: phase === 'project' ? { ...emptyAddress } : phase === 'search' ? { ...emptyAddress, projectId: address.projectId } : { ...address },
    payment: phase === 'payment' ? '' as const : payment,
    method: phase === 'method' ? false : method,
  };
}
