'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAppSelector } from '@/store/hooks';
import CoachDashboard from '@/components/analytics/CoachDashboard';
export default function CoachAnalysisPage() {
  const { isLoading, isAuthenticated, isAdmin } = useAppSelector(s => s.auth); const router = useRouter();
  useEffect(() => { if (!isLoading && (!isAuthenticated || !isAdmin)) router.replace(isAuthenticated ? '/' : '/login'); }, [isLoading, isAuthenticated, isAdmin, router]);
  if (isLoading || !isAuthenticated || !isAdmin) return <main className="grid min-h-screen place-items-center bg-[#081317] text-slate-300">Yüklənir…</main>;
  return <main className="min-h-screen bg-[#081317] px-4 py-8 font-sans sm:px-8"><div className="mx-auto max-w-[1440px]"><Link href="/admin" className="mb-6 inline-block text-sm text-slate-300 hover:text-white">İdarə paneli</Link><CoachDashboard /></div></main>;
}
