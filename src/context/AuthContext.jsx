import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import api, { setAuthToken, setUnauthorizedHandler } from '../api/axiosConfig';
import { auth, googleProvider } from '../lib/firebase';
import {
  ensureUserProfile,
  registerUserProfile,
  isBootstrappedAdmin,
} from '../services/firestoreApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const clearLocalSession = useCallback(() => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setFirebaseUser(null);
    setNeedsOnboarding(false);
    setUnreadCount(0);
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } finally {
      clearLocalSession();
    }
  }, [clearLocalSession]);

  const hydrateUser = useCallback(
    async (fbUser) => {
      const idToken = await fbUser.getIdToken();
      setAuthToken(idToken);
      setToken(idToken);
      setFirebaseUser(fbUser);

      const profile = await ensureUserProfile(
        fbUser.uid,
        fbUser.email || '',
        fbUser.displayName || 'MedVault User',
        Boolean(fbUser.emailVerified)
      );

      const adminVerified = isBootstrappedAdmin(fbUser.email, fbUser.emailVerified);
      if (profile) {
        if (profile.active === false && !adminVerified) {
          await signOut(auth);
          clearLocalSession();
          throw new Error('This account has been deactivated by an administrator.');
        }
        const resolvedRole = adminVerified
          ? 'ADMIN'
          : profile.role === 'ADMIN'
          ? 'PATIENT'
          : profile.role;
        const nextUser = {
          id: profile.uid || fbUser.uid,
          uid: profile.uid || fbUser.uid,
          email: profile.email || fbUser.email,
          role: resolvedRole,
          fullName: profile.fullName || fbUser.displayName || 'User',
          verified: Boolean(profile.verified),
          active: profile.active !== false,
          isAdminEmail: adminVerified,
        };
        setUser(nextUser);
        setNeedsOnboarding(false);
        return { needsOnboarding: false, user: nextUser };
      }

      setUser(null);
      setNeedsOnboarding(true);
      return { needsOnboarding: true, user: null, firebaseUser: fbUser };
    },
    [clearLocalSession]
  );

  useEffect(() => {
    setUnauthorizedHandler(clearLocalSession);
    return () => setUnauthorizedHandler(null);
  }, [clearLocalSession]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        clearLocalSession();
        setAuthReady(true);
        return;
      }

      try {
        await hydrateUser(fbUser);
      } catch (err) {
        console.error('Auth hydration failed:', err);
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [clearLocalSession, hydrateUser]);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    return hydrateUser(cred.user);
  }, [hydrateUser]);

  const signInWithEmail = useCallback(
    async (email, password) => {
      const cred = await signInWithEmailAndPassword(
        auth,
        String(email || '').trim().toLowerCase(),
        String(password || '')
      );
      return hydrateUser(cred.user);
    },
    [hydrateUser]
  );

  const completeRegistration = useCallback(async (input) => {
    const profile = await registerUserProfile(input);
    const fbUser = auth.currentUser;
    const nextUser = {
      id: profile.uid || fbUser?.uid,
      uid: profile.uid || fbUser?.uid,
      email: profile.email || fbUser?.email,
      role: profile.role,
      fullName: profile.fullName || fbUser?.displayName || 'User',
      verified: Boolean(profile.verified),
      active: profile.active !== false,
      isAdminEmail: isBootstrappedAdmin(fbUser?.email, fbUser?.emailVerified),
    };
    setUser(nextUser);
    setNeedsOnboarding(false);
    return nextUser;
  }, []);

  const refreshUnread = useCallback(async () => {
    if (!authReady || !user || !token) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.get('/api/notifications/my-alerts');
      const unread = (res.data || []).filter((n) => !n.read).length;
      setUnreadCount(unread);
    } catch {
      // Quietly ignore background unread check failures
    }
  }, [authReady, user, token]);

  useEffect(() => {
    if (authReady && user && token) {
      refreshUnread();
    }
  }, [authReady, user, token, refreshUnread]);

  const refreshUser = useCallback(async () => {
    if (!authReady || !auth.currentUser) return null;
    try {
      const res = await api.get('/api/users/me');
      setUser((prev) => (prev ? { ...prev, ...res.data } : res.data));
      return res.data;
    } catch {
      return null;
    }
  }, [authReady]);

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        token,
        authReady,
        needsOnboarding,
        isAuthenticated: Boolean(authReady && token && user),
        signInWithGoogle,
        signInWithEmail,
        completeRegistration,
        logout,
        refreshUser,
        unreadCount,
        refreshUnread,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}