'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api-client';
import type { DailySalesStats } from '@/lib/daily-sales';

export default function DailyDemoCounter() {
  const [stats, setStats] = useState<DailySalesStats | null>(null);
  const [error, setError] = useState(false), [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false, lastSuccess = 0, midnight: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      if (pending || controller.signal.aborted) return;
      pending = true;
      try {
        const result = await api<DailySalesStats>('sales/daily', 'GET', undefined, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setStats(result); setError(false); lastSuccess = Date.now();
        clearTimeout(midnight);
        midnight = setTimeout(() => { setStats(null); void load(); }, Math.max(1, result.resetAt - Date.now()));
      } catch {
        if (!controller.signal.aborted) { setStats(previous => previous && previous.resetAt > Date.now() ? previous : null); setError(true); }
      } finally { pending = false; }
    }
    const refresh = () => { if (!document.hidden && Date.now() - lastSuccess >= 60000) void load(); };
    void load();
    const timer = setInterval(refresh, 300000);
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { controller.abort(); clearInterval(timer); clearTimeout(midnight); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [reload]);

  return <span className="inline-flex shrink-0 items-center">
    <button type="button" aria-label="Günlük demo sayını yenilə" aria-busy={!stats && !error} onClick={() => setReload(value => value + 1)} className={`flex items-center gap-3 rounded-lg px-2 py-1 text-center focus-visible:outline-2 focus-visible:outline-[#00965e] sm:gap-4 ${error ? 'bg-red-50 text-red-600' : 'text-[#007a4d] hover:bg-[#00965e]/5'}`}>
      <span role="group" aria-label="Oynanan demo sayı" className="flex flex-col gap-0.5"><span className="whitespace-nowrap text-[10px] font-medium text-gray-500 sm:text-xs">Oynanan</span><strong aria-live="polite" className="text-lg tabular-nums">{stats?.started ?? '—'}</strong></span>
      <span role="group" aria-label="Tamamlanan demo sayı" className="flex flex-col gap-0.5"><span className="whitespace-nowrap text-[10px] font-medium text-gray-500 sm:text-xs">Tamamlanan</span><strong aria-live="polite" className="text-lg tabular-nums">{stats?.completed ?? '—'}</strong></span>
      <span role="group" aria-label="Yarım qalan demo sayı" className="flex flex-col gap-0.5"><span className="whitespace-nowrap text-[10px] font-medium text-gray-500 sm:text-xs">Yarım qalan</span><strong aria-live="polite" className="text-lg tabular-nums">{stats ? stats.aborted + stats.inProgress : '—'}</strong></span>
    </button>
    {error && <span role="alert" className="sr-only">Demo sayını yeniləmək olmadı. Sayın üzərinə basaraq təkrar yoxlayın.</span>}
  </span>;
}
