import test from 'node:test';
import assert from 'node:assert/strict';
import { configureStore } from '@reduxjs/toolkit';
import authReducer, { checkSession, clearSession, loginUser, logoutUser } from '../src/store/slices/authSlice';
import captchaReducer, { setCaptchaEnabled } from '../src/store/slices/captchaSlice';
import { SESSION_SECONDS } from '../src/lib/auth-config';
const user = { uid: 'student', email: 'student@example.com', name: 'Student', status: 'user' as const };
function signedIn() {
  const store = configureStore({ reducer: { auth: authReducer, captcha: captchaReducer } });
  store.dispatch(loginUser.fulfilled(user, 'login', { email: user.email, password: 'test-only-password' }));
  store.dispatch(setCaptchaEnabled(false));
  return store;
}
test('Temporary network, quota, server and malformed response errors preserve an authenticated user and CAPTCHA settings', async context => {
  const store = signedIn();
  let reply = async () => Response.json({ error: 'Temporarily unavailable' }, { status: 503 });
  context.mock.method(globalThis, 'fetch', () => reply());
  for (const response of [
    async () => { throw new TypeError('Offline'); },
    async () => Response.json({ error: 'service/quota-exceeded' }, { status: 503 }),
    async () => Response.json({ error: 'Temporary server error' }, { status: 500 }),
    async () => new Response('<html>Gateway timeout</html>', { status: 504 }),
  ]) {
    reply = response;
    assert.ok(checkSession.rejected.match(await store.dispatch(checkSession())));
    assert.equal(store.getState().auth.isAuthenticated, true);
    assert.equal(store.getState().auth.user?.uid, user.uid);
    assert.equal(store.getState().auth.isLoading, false);
    assert.equal(store.getState().captcha.enabled, false);
  }
  reply = async () => Response.json({ user });
  assert.ok(checkSession.fulfilled.match(await store.dispatch(checkSession())));
  assert.equal(store.getState().auth.isAuthenticated, true);
  assert.equal(store.getState().captcha.enabled, false);
});
test('Only a confirmed expired session clears authentication; delayed checks cannot overwrite a newer login or logout', async context => {
  const store = signedIn();
  let respond!: (response: Response) => void;
  context.mock.method(globalThis, 'fetch', () => new Promise<Response>(resolve => { respond = resolve; }));
  const oldCheck = store.dispatch(checkSession());
  const next = { ...user, uid: 'new-student', email: 'new@example.com' };
  store.dispatch(loginUser.pending('new-login', { email: next.email, password: 'test-only-password' }));
  store.dispatch(loginUser.fulfilled(next, 'new-login', { email: next.email, password: 'test-only-password' }));
  respond(Response.json({ error: 'auth/session-expired' }, { status: 401 })); await oldCheck;
  assert.equal(store.getState().auth.user?.uid, next.uid);
  const beforeLogout = store.dispatch(checkSession());
  store.dispatch(logoutUser.pending('logout'));
  store.dispatch(logoutUser.fulfilled(undefined, 'logout'));
  respond(Response.json({ user: next })); await beforeLogout;
  assert.equal(store.getState().auth.isAuthenticated, false);
  store.dispatch(loginUser.fulfilled(user, 'login', { email: user.email, password: 'test-only-password' }));
  const expired = store.dispatch(checkSession());
  respond(Response.json({ error: 'auth/session-expired' }, { status: 401 })); await expired;
  assert.equal(store.getState().auth.isAuthenticated, false);
  assert.equal(store.getState().auth.user, null);
  const cleared = store.dispatch(checkSession()); store.dispatch(clearSession());
  respond(Response.json({ user })); await cleared;
  assert.equal(store.getState().auth.isAuthenticated, false);
});
test('New sessions last seven days rather than expiring in the middle of a one-hour practice', () => {
  assert.equal(SESSION_SECONDS, 7 * 24 * 60 * 60);
});
