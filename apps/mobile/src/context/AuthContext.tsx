import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { User } from '@jit-campus/shared';
import {
  clearStoredJwt,
  getStoredJwt,
  mobileApi,
  saveStoredJwt,
} from '../api/client';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: (rollNumber: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const token = await getStoredJwt();
        if (token) {
          const me = await mobileApi.getMe();
          if (mounted) setUser(me);
        }
      } catch {
        await clearStoredJwt();
        if (mounted) setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(async (rollNumber: string, password: string) => {
    const auth = await mobileApi.login(rollNumber, password);
    await saveStoredJwt(auth.token);
    setUser(auth.user);
  }, []);

  const signOut = useCallback(async () => {
    await clearStoredJwt();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
