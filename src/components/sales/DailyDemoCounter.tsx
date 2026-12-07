'use client';

import { useEffect, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api-client';
import type { DailySalesStats } from '@/lib/daily-sales';

export default function DailyDemoCounter() {
  const [stats, setStats] = useState<DailySalesStats | null>(null);
  const [error, setError] = useState(false), [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false, midnight: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      if (pending || controller.signal.aborted) return;
      pending = true;
      try {
        const result = await api<DailySalesStats>('sales/daily', 'GET', undefined, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setStats(result); setError(false);
        clearTimeout(midnight);
        midnight = setTimeout(() => { setStats(null); void load(); }, Math.max(1, result.resetAt - Date.now()));
      } catch {
        if (!controller.signal.aborted) { setStats(previous => previous && previous.resetAt > Date.now() ? previous : null); setError(true); }
      } finally { pending = false; }
    }
    const refresh = () => { if (!document.hidden) void load(); };
    void load();
    const timer = setInterval(refresh, 60000);
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { controller.abort(); clearInterval(timer); clearTimeout(midnight); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [reload]);

  return <section aria-label="Günlük demo sayınız" className="mb-6 rounded-sm border border-[#00965e]/20 bg-white p-5 shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-base font-bold text-gray-800"><BarChart3 size={20} className="text-[#00965e]" />Bu gün oynadığınız demo</h2><button type="button" aria-label="Günlük demo sayını yenilə" onClick={() => setReload(value => value + 1)} className="rounded-sm p-2 text-gray-500 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-[#00965e]"><RefreshCw size={16} /></button></div>
    <div aria-live="polite" aria-atomic="true" className="mt-4">
      {stats ? <><p className="text-3xl font-bold tabular-nums text-[#007a4d]">{stats.started} <span className="text-sm font-medium text-gray-500">demo turu</span></p><div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-600"><span>Tamamlanan: <strong>{stats.completed}</strong></span><span>Yarım / elənən: <strong>{stats.aborted}</strong></span><span>Açıq: <strong>{stats.inProgress}</strong></span></div></> : !error && <p role="status" className="text-sm text-gray-500">Demo sayı yüklənir…</p>}
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-red-600">Demo sayını yeniləmək olmadı. Yenilə düyməsi ilə təkrar yoxlayın.</p>}
    <p className="mt-3 text-xs text-gray-400">Bu gün başladığınız bütün turlar sayılır. Bakı vaxtı ilə 00:00-da yenilənir.</p>
  </section>;
}
