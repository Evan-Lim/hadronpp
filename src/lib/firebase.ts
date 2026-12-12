import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type Auth } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const isStaticBuild = import.meta.env.VITE_STATIC_BUILD === 'true';

let authInstance: Auth | null = null;
let providerInstance: GoogleAuthProvider | null = null;

if (!isStaticBuild) {
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  authInstance = getAuth(app);
  providerInstance = new GoogleAuthProvider();
}

export const auth = authInstance as Auth;
export const googleAuthProvider = providerInstance as GoogleAuthProvider;

export const signInWithGoogle = () => {
  if (!authInstance || !providerInstance) {
    return Promise.reject(new Error('Cloud sync is disabled in static build.'));
  }
  return signInWithPopup(authInstance, providerInstance);
};

export const logOut = () => {
  if (!authInstance) return Promise.resolve();
  return signOut(authInstance);
};

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (!authInstance) {
    throw new Error('Cloud sync is disabled in static build.');
  }
  await authInstance.authStateReady();
  const user = authInstance.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
