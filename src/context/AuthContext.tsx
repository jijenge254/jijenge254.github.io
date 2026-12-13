import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient, getStoredToken, setStoredToken } from '../lib/apiClient';
import type { BusinessStorefront, NotificationItem, UserAccount, UserRole } from '../shared/types';

interface AuthContextValue {
  user: UserAccount | null;
  ownedBusinesses: BusinessStorefront[];
  loading: boolean;
  savedProductIds: string[];
  savedJobIds: string[];
  notifications: NotificationItem[];
  unreadCount: number;
  signIn: (email: string, password: string) => Promise<UserAccount>;
  quickSignInDemo: (email: string) => Promise<UserAccount>;
  registerAccount: (payload: Record<string, unknown>) => Promise<UserAccount>;
  signOut: () => void;
  switchRole: (role: UserRole) => Promise<void>;
  toggleSavedProduct: (productId: string) => void;
  toggleSavedJob: (jobId: string) => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SAVED_PRODUCTS_KEY = 'jijenge_saved_products';
const SAVED_JOBS_KEY = 'jijenge_saved_jobs';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [ownedBusinesses, setOwnedBusinesses] = useState<BusinessStorefront[]>([]);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [savedProductIds, setSavedProductIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_PRODUCTS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : ['prod-1'];
    } catch {
      return ['prod-1'];
    }
  });
  const [savedJobIds, setSavedJobIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_JOBS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const refreshNotifications = useCallback(async () => {
    if (!getStoredToken()) {
      setNotifications([]);
      return;
    }
    try {
      const res = await apiClient.getNotifications();
      setNotifications(res.data);
    } catch {
      setNotifications([]);
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiClient
      .me()
      .then((res) => {
        setUser(res.data.user);
        setOwnedBusinesses(res.data.ownedBusinesses);
        return refreshNotifications();
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
        setOwnedBusinesses([]);
      })
      .finally(() => setLoading(false));
  }, [refreshNotifications]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await apiClient.login(email, password);
      setStoredToken(res.data.token);
      setUser(res.data.user);
      setOwnedBusinesses(res.data.ownedBusinesses);
      await refreshNotifications();
      return res.data.user;
    },
    [refreshNotifications],
  );

  const quickSignInDemo = useCallback(
    async (email: string) => {
      return signIn(email, 'demo1234');
    },
    [signIn],
  );

  const registerAccount = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await apiClient.register(payload);
      setStoredToken(res.data.token);
      setUser(res.data.user);
      setOwnedBusinesses(res.data.ownedBusinesses);
      await refreshNotifications();
      return res.data.user;
    },
    [refreshNotifications],
  );

  const signOut = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setOwnedBusinesses([]);
    setNotifications([]);
  }, []);

  const switchRole = useCallback(async (role: UserRole) => {
    const res = await apiClient.switchRole(role);
    setStoredToken(res.data.token);
    setUser(res.data.user);
    setOwnedBusinesses(res.data.ownedBusinesses);
  }, []);

  const toggleSavedProduct = useCallback((productId: string) => {
    setSavedProductIds((prev) => {
      const next = prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId];
      try {
        localStorage.setItem(SAVED_PRODUCTS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleSavedJob = useCallback((jobId: string) => {
    setSavedJobIds((prev) => {
      const next = prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId];
      try {
        localStorage.setItem(SAVED_JOBS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    await apiClient.markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        ownedBusinesses,
        loading,
        savedProductIds,
        savedJobIds,
        notifications,
        unreadCount,
        signIn,
        quickSignInDemo,
        registerAccount,
        signOut,
        switchRole,
        toggleSavedProduct,
        toggleSavedJob,
        refreshNotifications,
        markNotificationRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
