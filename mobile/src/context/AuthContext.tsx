import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { API_ENDPOINTS } from '../config/api';
import api, { onUnauthorized } from '../services/api';
import {
  clearStoredSession,
  getStoredSession,
  saveStoredSession,
  saveStoredUserId,
} from '../services/authStorage';
import { disconnectWebSocket, initWebSocket } from '../services/websocket';

type AuthContextValue = {
  isAuthenticated: boolean;
  isLoading: boolean;
  userId: string | null;
  login: (token: string, userId: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUserId: () => Promise<string | null>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  const logout = useCallback(async () => {
    await clearStoredSession();
    disconnectWebSocket();
    setIsAuthenticated(false);
    setUserId(null);
  }, []);

  const refreshUserId = useCallback(async () => {
    const response = await api.get(API_ENDPOINTS.PROFILE.ME);
    const resolvedUserId = response.data.user?.id ?? null;
    if (resolvedUserId) {
      await saveStoredUserId(resolvedUserId);
      setUserId(resolvedUserId);
    }
    return resolvedUserId;
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const { token, userId: storedUserId } = await getStoredSession();

      if (!token) {
        setIsAuthenticated(false);
        setUserId(null);
        return;
      }

      setIsAuthenticated(true);
      initWebSocket(token);

      if (storedUserId) {
        setUserId(storedUserId);
      } else {
        await refreshUserId();
      }
    } catch (error) {
      console.error('Auth bootstrap error:', error);
      await logout();
    } finally {
      setIsLoading(false);
    }
  }, [logout, refreshUserId]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const unsubscribe = onUnauthorized(() => {
      logout().catch((error) => {
        console.error('Unauthorized logout error:', error);
      });
    });

    return unsubscribe;
  }, [logout]);

  const login = useCallback(async (token: string, nextUserId: string) => {
    await saveStoredSession(token, nextUserId);
    setIsAuthenticated(true);
    setUserId(nextUserId);
    initWebSocket(token);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated,
      isLoading,
      userId,
      login,
      logout,
      refreshUserId,
    }),
    [isAuthenticated, isLoading, login, logout, refreshUserId, userId]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return value;
};
