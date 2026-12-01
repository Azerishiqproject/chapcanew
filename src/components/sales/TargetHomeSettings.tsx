'use client';
import { House } from 'lucide-react';
import { emptyAddress, findApartment, salesCatalog, type SalesAddress } from '@/lib/sales-catalog';

export default function TargetHomeSettings({ value, disabled, onChange }: { value?: SalesAddress | null; disabled: boolean; onChange: (target: SalesAddress | null) => void }) {
  const apartment = value ? findApartment(value) : null;
  const input = 'mt-2 w-full rounded-sm border border-gray-200 bg-white p-2.5 text-sm text-gray-800 outline-none focus:border-[#00965e] focus:ring-1 focus:ring-[#00965e] disabled:bg-gray-50';
  return <fieldset disabled={disabled} className="mt-8 rounded-sm border border-gray-200 p-5">
    <legend className="flex items-center gap-2 px-2 text-[15px] font-bold text-gray-800"><House size={18} className="text-[#00965e]" />Almaq istədiyiniz mənzil</legend>
    <label className="flex items-center gap-3 text-sm font-medium text-gray-800"><input type="checkbox" checked={!!value} onChange={event => onChange(event.target.checked ? { ...emptyAddress, projectId: '300019' } : null)} className="h-4 w-4 accent-[#00965e]" />Hədəf mənzil yoxlaması</label>
    <p className="mt-2 text-xs leading-relaxed text-gray-500">Öz mənzilinizin ünvanını yazın. Başqa mənzil axtarsanız, yarışdan kənarlaşdırılacaqsınız.</p>
    {value && <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-xs font-bold text-gray-600 sm:col-span-2 lg:col-span-4">Layihə<select aria-label="Hədəf layihə" className={input} value={value.projectId} onChange={event => onChange({ ...emptyAddress, projectId: event.target.value })}><option value="">Layihəni seçin</option>{salesCatalog.projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
      {([{ field: 'building', label: 'Bina nömrəsi' }, { field: 'entrance', label: 'Giriş nömrəsi' }, { field: 'floor', label: 'Mərtəbə nömrəsi' }, { field: 'apartment', label: 'Mənzil nömrəsi' }] as const).map(({ field, label }) => <label key={field} className="text-xs font-bold text-gray-600">{label}<input type="text" inputMode="numeric" maxLength={8} aria-label={`Hədəf ${label.toLocaleLowerCase('az')}`} className={input} placeholder="Nömrə" value={value[field]} onChange={event => onChange({ ...value, [field]: event.target.value.replace(/\D/g, '').slice(0, 8) })} /></label>)}
    </div>}
    {apartment && <p className="mt-4 text-sm font-medium text-[#007a4d]" role="status">Mənzil siyahıda var · {apartment.rooms} otaq · {apartment.internalArea.toFixed(2)} m²</p>}
  </fieldset>;
}
