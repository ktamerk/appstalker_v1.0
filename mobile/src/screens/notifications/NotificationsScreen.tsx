import React, { useMemo, useState } from 'react';
import { FlatList, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppIcon from '../../components/AppIcon';

import api from '../../services/api';
import { API_ENDPOINTS } from '../../config/api';
import { NotificationItem, useNotifications } from '../../context/NotificationsContext';
import { getImageSource } from '../../utils/iconHelpers';
import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

const parseMetadata = (value?: string | null) => {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

export default function NotificationsScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [requestActionBusy, setRequestActionBusy] = useState<Record<string, boolean>>({});
  const { notifications, digest, milestones, isLoading, refreshAll, markAsRead } = useNotifications();

  const todayNotifications = useMemo(() => {
    return notifications.filter((item) => {
      const date = new Date(item.createdAt);
      return new Date().toDateString() === date.toDateString();
    });
  }, [notifications]);

  const earlierNotifications = useMemo(() => {
    return notifications.filter((item) => {
      const date = new Date(item.createdAt);
      return new Date().toDateString() !== date.toDateString();
    });
  }, [notifications]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAll();
    } catch (error) {
      console.error('Notifications refresh error:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleRequestAction = async (item: NotificationItem, status: 'accepted' | 'rejected') => {
    const metadata = parseMetadata(item.metadata);
    const requestId = metadata?.requestId;
    if (!requestId) return;

    setRequestActionBusy((prev) => ({ ...prev, [item.id]: true }));

    try {
      await api.put(API_ENDPOINTS.SOCIAL.UPDATE_REQUEST(requestId), { status });
      await markAsRead(item.id);
    } catch (error) {
      console.error('Request action error:', error);
    } finally {
      setRequestActionBusy((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const getNotificationColor = (type: string) => {
    if (type === 'new_follower') return colors.primary;
    if (type === 'new_app') return colors.accent;
    if (type === 'profile_like') return colors.danger;
    if (type === 'friend_request' || type === 'follow_request') return colors.success;
    return colors.text;
  };

  const getNotificationIconName = (type: string) => {
    if (type === 'new_follower') return 'person-add-outline';
    if (type === 'new_app') return 'phone-portrait-outline';
    if (type === 'profile_like') return 'heart-outline';
    if (type === 'friend_request' || type === 'follow_request') return 'people-outline';
    return 'notifications-outline';
  };

  const formatRelativeTime = (date: string) => {
    const now = new Date();
    const then = new Date(date);
    const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return then.toLocaleDateString();
  };

  const renderNotification = ({ item }: { item: NotificationItem }) => {
    const accentColor = getNotificationColor(item.type);
    const metadata = parseMetadata(item.metadata);
    const canRespond =
      !item.isRead &&
      (item.type === 'friend_request' || item.type === 'follow_request') &&
      Boolean(metadata?.requestId);
    const avatarSource = getImageSource(item.relatedUser?.avatarUrl);

    return (
      <View style={styles.notificationCard}>
        <View style={[styles.notificationAvatar, { backgroundColor: `${accentColor}1A` }]}>
          {avatarSource ? (
            <Image source={{ uri: avatarSource }} style={styles.notificationAvatarImg} />
          ) : (
            <AppIcon name={getNotificationIconName(item.type)} size={20} color={accentColor} />
          )}
        </View>

        <View style={styles.notificationBody}>
          <TouchableOpacity
            onPress={() => {
              markAsRead(item.id);
              if (item.relatedUser) {
                navigation.navigate('UserProfile', { username: item.relatedUser.username });
              }
            }}
          >
            <View style={styles.notificationTop}>
              <Text style={styles.notificationMessage}>
                <Text style={styles.notificationName}>{item.relatedUser?.displayName || 'Someone'}</Text>{' '}
                {item.content}
              </Text>
              {!item.isRead && <View style={[styles.unreadDot, { backgroundColor: accentColor }]} />}
            </View>
            <Text style={styles.notificationTime}>{formatRelativeTime(item.createdAt)}</Text>
          </TouchableOpacity>

          {canRespond && (
            <View style={styles.requestActions}>
              <TouchableOpacity
                style={[styles.requestButton, styles.requestButtonGhost]}
                onPress={() => handleRequestAction(item, 'rejected')}
                disabled={Boolean(requestActionBusy[item.id])}
              >
                <Text style={styles.requestButtonGhostText}>Decline</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.requestButton, styles.requestButtonPrimary]}
                onPress={() => handleRequestAction(item, 'accepted')}
                disabled={Boolean(requestActionBusy[item.id])}
              >
                <Text style={styles.requestButtonPrimaryText}>
                  {requestActionBusy[item.id] ? '...' : 'Approve'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  if (isLoading && notifications.length === 0) {
    return (
      <View style={styles.loadingState}>
        <Text style={styles.loadingTitle}>Loading inbox</Text>
        <Text style={styles.loadingText}>Pulling the latest activity.</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <AppIcon name="notifications" size={18} color={colors.white} />
          </View>
          <Text style={styles.heroKicker}>ACTIVITY INBOX</Text>
        </View>
        <Text style={styles.heroTitle}>What changed around you</Text>
        <Text style={styles.heroSubtitle}>
          Follow requests, profile reactions and new app visibility in one stream.
        </Text>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Today</Text>
        <Text style={styles.sectionHint}>{todayNotifications.length}</Text>
      </View>
      <FlatList
        data={todayNotifications}
        renderItem={renderNotification}
        keyExtractor={(item) => item.id}
        scrollEnabled={false}
        ListEmptyComponent={<View style={styles.inlineEmpty}><Text style={styles.inlineEmptyText}>No new activity today.</Text></View>}
      />

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Earlier</Text>
        <Text style={styles.sectionHint}>{earlierNotifications.length}</Text>
      </View>
      <FlatList
        data={earlierNotifications}
        renderItem={renderNotification}
        keyExtractor={(item) => `${item.id}-earlier`}
        scrollEnabled={false}
      />

      {digest && (
        <View style={styles.insightCard}>
          <Text style={styles.insightKicker}>WEEKLY DIGEST</Text>
          <Text style={styles.insightTitle}>Your network snapshot</Text>
          <Text style={styles.insightBody}>{digest.summary}</Text>
          <View style={styles.insightRow}>
            {digest.stats?.avatars?.slice?.(0, 4)?.map((url: string, index: number) => (
              <Image key={`${url}-${index}`} source={{ uri: url }} style={styles.digestAvatar} />
            ))}
            <Text style={styles.insightHint}>New followers: {digest.stats?.newFollowers || 0}</Text>
          </View>
        </View>
      )}

      {milestones.length > 0 && (
        <View style={styles.milestoneCard}>
          <Text style={styles.insightKicker}>MILESTONE</Text>
          <Text style={styles.insightTitle}>{milestones[0].title}</Text>
          <Text style={styles.insightBody}>Your public app graph is starting to get discovered.</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  hero: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.card,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroBadge: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroKicker: {
    fontSize: typography.caption,
    letterSpacing: 1.4,
    color: colors.textSoft,
    fontWeight: '700',
  },
  heroTitle: {
    marginTop: spacing.md,
    fontSize: typography.h1,
    fontWeight: '700',
    color: colors.text,
  },
  heroSubtitle: {
    marginTop: spacing.xs,
    fontSize: typography.body,
    color: colors.textMuted,
    lineHeight: 22,
  },
  sectionHeader: {
    marginTop: spacing.xl,
    marginBottom: spacing.xs,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  sectionTitle: {
    fontSize: typography.h3,
    fontWeight: '700',
    color: colors.text,
  },
  sectionHint: {
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
  notificationCard: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    flexDirection: 'row',
    gap: spacing.sm,
    ...shadows.soft,
  },
  notificationAvatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationAvatarImg: {
    width: 46,
    height: 46,
    borderRadius: 16,
  },
  notificationBody: {
    flex: 1,
  },
  notificationTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  notificationMessage: {
    flex: 1,
    color: colors.text,
    fontSize: typography.bodySm,
    lineHeight: 20,
  },
  notificationName: {
    fontWeight: '700',
  },
  notificationTime: {
    marginTop: spacing.xs,
    fontSize: typography.caption,
    color: colors.textSoft,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  requestActions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  requestButton: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
  },
  requestButtonGhost: {
    backgroundColor: colors.surfaceMuted,
  },
  requestButtonPrimary: {
    backgroundColor: colors.text,
  },
  requestButtonGhostText: {
    color: colors.text,
    fontWeight: '700',
  },
  requestButtonPrimaryText: {
    color: colors.white,
    fontWeight: '700',
  },
  insightCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.soft,
  },
  milestoneCard: {
    marginTop: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.xl,
    padding: spacing.xl,
  },
  insightKicker: {
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 1.3,
    color: colors.textSoft,
  },
  insightTitle: {
    marginTop: spacing.sm,
    fontSize: typography.h3,
    fontWeight: '700',
    color: colors.text,
  },
  insightBody: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.bodySm,
    lineHeight: 20,
  },
  insightRow: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  digestAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  insightHint: {
    color: colors.textMuted,
    fontSize: typography.bodySm,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.xxxl,
  },
  loadingTitle: {
    fontSize: typography.h3,
    fontWeight: '700',
    color: colors.text,
  },
  loadingText: {
    marginTop: spacing.xs,
    color: colors.textMuted,
  },
  inlineEmpty: {
    paddingVertical: spacing.lg,
  },
  inlineEmptyText: {
    color: colors.textSoft,
  },
});
