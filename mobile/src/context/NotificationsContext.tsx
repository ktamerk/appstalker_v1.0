import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { API_ENDPOINTS } from '../config/api';
import { subscribeToWebSocketMessages } from '../services/websocket';

export type NotificationItem = {
  id: string;
  type: string;
  content: string;
  metadata?: string | null;
  isRead: boolean;
  createdAt: string;
  relatedUser?: {
    id: string;
    username: string;
    displayName?: string;
    avatarUrl?: string | null;
  } | null;
};

type NotificationsContextValue = {
  notifications: NotificationItem[];
  digest: any | null;
  milestones: any[];
  unreadCount: number;
  isLoading: boolean;
  refreshAll: () => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
  reset: () => void;
};

const NotificationsContext = createContext<NotificationsContextValue | undefined>(undefined);

export function NotificationsProvider({
  children,
  isAuthenticated,
}: {
  children: React.ReactNode;
  isAuthenticated: boolean;
}) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [digest, setDigest] = useState<any | null>(null);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const refreshNotifications = useCallback(async () => {
    const response = await api.get(API_ENDPOINTS.NOTIFICATIONS.ALL);
    setNotifications(response.data.notifications || []);
  }, []);

  const refreshHighlights = useCallback(async () => {
    const response = await api.get(API_ENDPOINTS.NOTIFICATIONS.HIGHLIGHTS);
    setDigest(response.data.digest || null);
    setMilestones(response.data.milestones || []);
  }, []);

  const refreshAll = useCallback(async () => {
    setIsLoading(true);
    try {
      await Promise.all([refreshNotifications(), refreshHighlights()]);
    } finally {
      setIsLoading(false);
    }
  }, [refreshHighlights, refreshNotifications]);

  const reset = useCallback(() => {
    setNotifications([]);
    setDigest(null);
    setMilestones([]);
    setIsLoading(false);
  }, []);

  const markAsRead = useCallback(async (notificationId: string) => {
    await api.put(API_ENDPOINTS.NOTIFICATIONS.MARK_READ(notificationId));
    setNotifications((prev) =>
      prev.map((notification) =>
        notification.id === notificationId ? { ...notification, isRead: true } : notification
      )
    );
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      reset();
      return;
    }

    refreshAll().catch((error) => {
      console.error('Initial notifications load error:', error);
      setIsLoading(false);
    });

    const unsubscribe = subscribeToWebSocketMessages((message) => {
      if (message.type === 'notification') {
        refreshNotifications().catch((error) => {
          console.error('WebSocket notifications refresh error:', error);
        });
      }
    });

    return unsubscribe;
  }, [isAuthenticated, refreshNotifications, refreshAll, reset]);

  const value = useMemo<NotificationsContextValue>(() => ({
    notifications,
    digest,
    milestones,
    unreadCount: notifications.filter((notification) => !notification.isRead).length,
    isLoading,
    refreshAll,
    markAsRead,
    reset,
  }), [digest, isLoading, milestones, notifications]);

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

export const useNotifications = () => {
  const value = useContext(NotificationsContext);
  if (!value) {
    throw new Error('useNotifications must be used within NotificationsProvider');
  }
  return value;
};
