import React, { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Image, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import api from '../services/api';
import { API_ENDPOINTS } from '../config/api';
import { getImageSource } from '../utils/iconHelpers';
import { colors, layout, radius, shadows, spacing, typography } from '../theme/tokens';

interface FollowingFeedProps {
  navigation: any;
  onRefreshStart?: () => void;
  ListHeaderComponent?: React.ReactElement | null;
  searchQuery?: string;
}

export default function FollowingFeed({
  navigation,
  onRefreshStart,
  ListHeaderComponent,
  searchQuery,
}: FollowingFeedProps) {
  const [following, setFollowing] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadFeed();
  }, []);

  const loadFeed = async () => {
    try {
      const response = await api.get(API_ENDPOINTS.SOCIAL.FEED_FOLLOWING);
      const followingUsers = (response.data.following || []).map((user: any) => ({
        ...user,
        suggested: false,
      }));
      const suggestedUsers = (response.data.suggestions || []).map((user: any) => ({
        ...user,
        suggested: true,
      }));

      setFollowing([...followingUsers, ...suggestedUsers]);
    } catch (error) {
      console.error('Load feed error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    if (onRefreshStart) {
      onRefreshStart();
    }
    loadFeed();
  };

  const handleFollowToggle = async (user: any) => {
    const { id, isFollowing, isFollowRequested } = user;
    if (!id) return;
    setPendingIds((prev) => new Set(prev).add(id));

    try {
      if (isFollowing || isFollowRequested) {
        await api.delete(API_ENDPOINTS.SOCIAL.UNFOLLOW(id));
        setFollowing((prev) =>
          prev.map((row) =>
            row.id === id ? { ...row, isFollowing: false, isFollowRequested: false } : row
          )
        );
      } else {
        const response = await api.post(API_ENDPOINTS.SOCIAL.FOLLOW(id));
        setFollowing((prev) =>
          prev.map((row) =>
            row.id === id
              ? {
                  ...row,
                  isFollowing: !response.data.requestPending,
                  isFollowRequested: Boolean(response.data.requestPending),
                }
              : row
          )
        );
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to update follow status');
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const filteredUsers = useMemo(() => {
    if (!searchQuery?.trim()) {
      return following;
    }
    const query = searchQuery.toLowerCase();
    return following.filter((item: any) => {
      const matchesName =
        item.displayName?.toLowerCase().includes(query) ||
        item.username?.toLowerCase().includes(query);
      const matchesApps = item.apps?.some(
        (app: any) =>
          app.appName?.toLowerCase().includes(query) ||
          app.packageName?.toLowerCase().includes(query)
      );
      return matchesName || matchesApps;
    });
  }, [following, searchQuery]);

  const renderUser = ({ item }: any) => {
    const avatarSource = getImageSource(item.avatarUrl);
    const actionDisabled = pendingIds.has(item.id);
    const buttonText = item.isFollowing ? 'Following' : item.isFollowRequested ? 'Requested' : 'Follow';
    const cardTitle = item.suggested ? 'Suggested for you' : 'Already in your graph';
    const subtitle =
      item.apps?.length > 0
        ? `${item.apps.length} visible apps`
        : item.bio || 'No visible apps yet';

    return (
      <View style={styles.card}>
        <Text style={styles.cardTag}>{cardTitle}</Text>
        <TouchableOpacity
          style={styles.headerRow}
          onPress={() => navigation.navigate('UserProfile', { username: item.username })}
        >
          {avatarSource ? (
            <Image source={{ uri: avatarSource }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarInitial}>{item.displayName?.[0]?.toUpperCase() || '?'}</Text>
            </View>
          )}
          <View style={styles.userBlock}>
            <Text style={styles.displayName}>{item.displayName}</Text>
            <Text style={styles.username}>@{item.username}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
          <TouchableOpacity
            style={[
              styles.followButton,
              (item.isFollowing || item.isFollowRequested) && styles.followButtonActive,
              actionDisabled && styles.followButtonDisabled,
            ]}
            onPress={() => handleFollowToggle(item)}
            disabled={actionDisabled}
          >
            <Text
              style={[
                styles.followButtonText,
                (item.isFollowing || item.isFollowRequested) && styles.followButtonTextActive,
              ]}
            >
              {buttonText}
            </Text>
          </TouchableOpacity>
        </TouchableOpacity>

        {item.apps && item.apps.length > 0 && (
          <View style={styles.appsStrip}>
            <View style={styles.appsMeta}>
              <Text style={styles.appsMetaLabel}>Recently visible</Text>
            </View>
            <View style={styles.appsRow}>
              {item.apps.slice(0, 4).map((app: any, index: number) => {
                const iconSource = getImageSource(app.appIcon);
                return iconSource ? (
                  <Image key={app.id || index} source={{ uri: iconSource }} style={styles.appIcon} />
                ) : (
                  <View key={app.id || index} style={styles.appIconFallback}>
                    <Text style={styles.appIconInitial}>{app.appName?.[0]?.toUpperCase() || '?'}</Text>
                  </View>
                );
              })}
              {item.apps.length > 4 && (
                <View style={styles.moreCircle}>
                  <Text style={styles.moreText}>+{item.apps.length - 4}</Text>
                </View>
              )}
            </View>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>Loading your network</Text>
        <Text style={styles.emptyText}>Pulling the latest visible installs.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={filteredUsers}
      renderItem={renderUser}
      keyExtractor={(item: any, index) => `${item.id || index}`}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>
            {searchQuery?.trim() ? 'No matches found' : 'Your network is quiet'}
          </Text>
          <Text style={styles.emptyText}>
            {searchQuery?.trim()
              ? 'Try a person, handle or app name.'
              : 'Start following people to see what becomes visible.'}
          </Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: spacing.xl,
    paddingHorizontal: layout.screenPadding,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    ...shadows.soft,
  },
  cardTag: {
    fontSize: typography.caption,
    letterSpacing: 1.1,
    color: colors.textSoft,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 18,
  },
  avatarFallback: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: typography.h3,
  },
  userBlock: {
    flex: 1,
  },
  displayName: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  username: {
    color: colors.textSoft,
    fontSize: typography.bodySm,
    marginTop: 2,
  },
  subtitle: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.bodySm,
  },
  followButton: {
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.primarySoft,
  },
  followButtonActive: {
    backgroundColor: colors.text,
  },
  followButtonDisabled: {
    opacity: 0.6,
  },
  followButtonText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: typography.bodySm,
  },
  followButtonTextActive: {
    color: colors.white,
  },
  appsStrip: {
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  appsMeta: {
    marginBottom: spacing.sm,
  },
  appsMetaLabel: {
    color: colors.textSoft,
    fontSize: typography.caption,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  appsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  appIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
  },
  appIconFallback: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appIconInitial: {
    color: colors.text,
    fontWeight: '700',
  },
  moreCircle: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: {
    color: colors.accent,
    fontWeight: '700',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.xxxl,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
  },
  emptyTitle: {
    fontSize: typography.h3,
    fontWeight: '700',
    color: colors.text,
  },
  emptyText: {
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});
