'use client';
import type { StepWaitFilter } from '@/lib/sales-wait';
export default function StepWaitSelect({ value = 'all', onChange }: { value?: StepWaitFilter; onChange: (value: StepWaitFilter) => void }) {
  return <label className="block text-sm text-slate-300">Addımlar arasında gözləmə<select aria-label="Analiz gözləmə rejimi" value={value} onChange={e => onChange(e.target.value as StepWaitFilter)} className="mt-2 w-full rounded-xl border border-white/15 bg-[#13272e] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-300"><option value="all">Bütün gözləmə rejimləri</option><option value="5">5 saniyə gözləmə ilə</option><option value="0">5 saniyə gözləmə olmadan</option><option value="unknown">Gözləməsi qeydə alınmayan əvvəlki turlar</option></select></label>;
}
