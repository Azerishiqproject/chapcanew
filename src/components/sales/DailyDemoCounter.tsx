'use client';

import { useEffect, useState } from 'react';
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

  return <span className="inline-flex shrink-0 items-center">
    <button type="button" aria-label="Günlük demo sayını yenilə" aria-busy={!stats && !error} onClick={() => setReload(value => value + 1)} className={`min-w-10 rounded-full px-3 py-1.5 text-lg font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-[#00965e] ${error ? 'bg-red-50 text-red-600' : 'bg-[#00965e]/10 text-[#007a4d] hover:bg-[#00965e]/15'}`}>
      <span aria-live="polite" aria-atomic="true">{stats?.started ?? '—'}</span>
    </button>
    {error && <span role="alert" className="sr-only">Demo sayını yeniləmək olmadı. Sayın üzərinə basaraq təkrar yoxlayın.</span>}
  </span>;
}
