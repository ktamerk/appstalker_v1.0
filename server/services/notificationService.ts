import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { follows, installedApps, notifications, profiles, users } from '../../shared/schema';
import { db } from '../db';
import { ServiceError } from '../lib/serviceError';
import { broadcastToUser } from '../websocket';

type NotificationInsert = typeof notifications.$inferInsert;

export const createNotification = async (values: NotificationInsert) => {
  const [notification] = await db.insert(notifications).values(values).returning();

  if (notification) {
    broadcastToUser(notification.userId, {
      type: 'notification',
      data: notification,
    });
  }

  return notification;
};

export const getNotificationsForUser = async (userId: string) => {
  const userNotifications = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      content: notifications.content,
      metadata: notifications.metadata,
      isRead: notifications.isRead,
      createdAt: notifications.createdAt,
      relatedUser: {
        id: users.id,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      },
    })
    .from(notifications)
    .leftJoin(users, eq(notifications.relatedUserId, users.id))
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(50);

  return { notifications: userNotifications };
};

export const getNotificationHighlights = async (userId: string) => {
  const since = new Date();
  since.setDate(since.getDate() - 7);

  const weeklyStats = await db
    .select({
      type: notifications.type,
      count: sql<number>`count(*)::int`,
    })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), gte(notifications.createdAt, since)))
    .groupBy(notifications.type);

  const statsMap = new Map(weeklyStats.map((row) => [row.type, row.count]));
  const stats = {
    newFollowers: statsMap.get('new_follower') ?? 0,
    appInstalls: statsMap.get('new_app') ?? 0,
    profileLikes: statsMap.get('profile_like') ?? 0,
  };

  const installLabel = stats.appInstalls === 1 ? 'friend' : 'friends';
  const digest = {
    summary: `This week: ${stats.appInstalls} ${installLabel} installed new apps`,
    stats,
    since: since.toISOString(),
  };

  const [followerRow] = await db
    .select({ followersCount: sql<number>`count(*)::int` })
    .from(follows)
    .where(eq(follows.followingId, userId));

  const [discoverRow] = await db
    .select({ discoveryCount: sql<number>`coalesce(sum(${installedApps.discoverCount}), 0)::int` })
    .from(installedApps)
    .where(eq(installedApps.userId, userId));

  const milestones = [
    {
      id: 'discoveries_10',
      title: '10 people discovered apps from you',
      progress: discoverRow?.discoveryCount ?? 0,
      target: 10,
    },
    {
      id: 'followers_10',
      title: 'Your profile reached 10 followers',
      progress: followerRow?.followersCount ?? 0,
      target: 10,
    },
  ];

  return { digest, milestones };
};

export const markNotificationAsRead = async (userId: string, notificationId: string) => {
  const [updated] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
    .returning();

  if (!updated) {
    throw new ServiceError(404, 'Notification not found');
  }

  return {
    message: 'Notification marked as read',
    notification: updated,
  };
};

export const markAllNotificationsAsRead = async (userId: string) => {
  await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, userId));
  return { message: 'All notifications marked as read' };
};
