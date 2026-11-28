'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/store/slices/authSlice';
import CaptchaTrainer from '@/components/training/CaptchaTrainer';
export default function ChapcaPage() {
  const { user, isAuthenticated, isLoading } = useAppSelector(state => state.auth);
  const dispatch = useAppDispatch(), router = useRouter();
  useEffect(() => { if (!isLoading && !isAuthenticated) router.push('/login'); }, [isLoading, isAuthenticated, router]);
  if (isLoading || !isAuthenticated || !user) return <main className="grid min-h-screen place-items-center bg-[#09171c] text-slate-400">Yüklənir…</main>;
  return <CaptchaTrainer key={user.uid} user={user} onHome={() => router.push('/')} onProfile={() => router.push('/profile')} onLogout={async () => { const action = await dispatch(logoutUser()); if (logoutUser.fulfilled.match(action)) router.push('/login'); }} />;
}
