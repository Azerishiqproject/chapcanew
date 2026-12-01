'use client';
import { CircleX } from 'lucide-react';
import { projectFor, type SalesAddress } from '@/lib/sales-catalog';

function Address({ title, address }: { title: string; address: SalesAddress }) {
  return <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-left text-sm text-gray-700"><p className="mb-2 font-bold">{title}</p><p>{projectFor(address.projectId)?.name}</p><p className="mt-1">Bina {address.building} · Giriş {address.entrance} · Mərtəbə {address.floor} · Mənzil {address.apartment}</p></div>;
}
export default function SalesElimination({ target, searched, onRestart }: { target: SalesAddress; searched: SalesAddress; onRestart: () => void }) {
  return <main className="mx-auto my-12 max-w-2xl rounded-xl border border-red-100 bg-white p-6 text-center shadow-sm sm:p-9">
    <CircleX size={48} className="mx-auto mb-4 text-red-600" />
    <h1 className="text-2xl font-bold text-red-700">Yanlış mənzil axtardınız</h1>
    <p role="alert" className="mt-3 text-gray-700">Seçdiyiniz ünvan hədəf mənzilinizə uyğun gəlmir. Yarışdan kənarlaşdırıldınız.</p>
    <div className="my-6 space-y-3"><Address title="Axtardığınız mənzil" address={searched} /><Address title="Seçməli olduğunuz mənzil" address={target} /></div>
    <button onClick={onRestart} className="rounded-lg bg-[#00965e] px-8 py-3 font-bold text-white hover:bg-[#007a4d]">Yeni məşqə başla</button>
  </main>;
}
