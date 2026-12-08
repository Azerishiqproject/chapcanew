'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api, errorMessage } from '@/lib/api-client';

export default function DeleteRunButton({ kind, id, label, onDeleted }: { kind: 'sales' | 'aim' | 'chapca'; id: string; label: string; onDeleted: () => void | Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  async function remove() {
    if (deleting) return;
    setDeleting(true); setError('');
    try {
      await api(`sessions/${kind}/${encodeURIComponent(id)}`, 'DELETE');
    } catch (cause) {
      setError(errorMessage(cause)); setDeleting(false); return;
    }
    await onDeleted();
  }
  return <div className="border-t border-white/10 px-4 py-3 text-sm">
    {confirming ? <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Turun silinməsini təsdiqlə">
      <p className="text-red-200">Bu tur və detalları həmişəlik silinsin?</p>
      <button disabled={deleting} onClick={() => void remove()} className="rounded-lg bg-red-500/20 px-3 py-2 font-semibold text-red-200 disabled:opacity-40">{deleting ? 'Silinir…' : 'Təsdiqlə və sil'}</button>
      <button disabled={deleting} onClick={() => { setConfirming(false); setError(''); }} className="rounded-lg border border-white/15 px-3 py-2 text-slate-300 disabled:opacity-40">Ləğv et</button>
    </div> : <button aria-label={`${label} — turu sil`} onClick={() => setConfirming(true)} className="flex items-center gap-2 rounded-lg px-2 py-1 text-red-300 hover:bg-red-400/10"><Trash2 size={15} />Turu sil</button>}
    {error && <p role="alert" className="mt-2 text-red-200">{error}</p>}
  </div>;
}
