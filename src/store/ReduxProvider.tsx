'use client';

import { Provider } from 'react-redux';
import { store } from './store';
import { useEffect } from 'react';
import { useAppDispatch } from './hooks';
import { checkSession, clearSession } from './slices/authSlice';

function SessionManager() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    localStorage.removeItem('auth_session');
    let pending = false, lastCheck = 0;
    async function check(force = false) {
      if (pending || (!force && (document.hidden || !store.getState().auth.isAuthenticated || Date.now() - lastCheck < 60000))) return;
      pending = true; lastCheck = Date.now();
      try { await dispatch(checkSession()); } finally { pending = false; }
    }
    void check(true);
    const refresh = () => { void check(); };
    const interval = setInterval(refresh, 300000);
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);

    const expire = () => dispatch(clearSession());
    window.addEventListener('chapca-session-expired', expire);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('chapca-session-expired', expire);
    };
  }, [dispatch]);

  return null;
}

export function ReduxProvider({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <SessionManager />
      {children}
    </Provider>
  );
}
