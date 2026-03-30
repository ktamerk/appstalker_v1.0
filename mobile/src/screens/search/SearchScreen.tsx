import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppIcon from '../../components/AppIcon';

import api from '../../services/api';
import { API_ENDPOINTS } from '../../config/api';
import { getImageSource } from '../../utils/iconHelpers';
import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

type SimilarUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  matchScore?: number;
  overlapCount?: number;
  sharedApps?: string[];
  isFollowing?: boolean;
  isFollowRequested?: boolean;
};

const RECENTS_KEY = 'recentSimilarSearches';
const MAX_RECENTS = 6;

export default function SearchScreen({ navigation }: any) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<SimilarUser[]>([]);
  const [recents, setRecents] = useState<string[]>([]);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadRecents();
    fetchSimilar();
  }, []);

  const loadRecents = async () => {
    try {
      const stored = await AsyncStorage.getItem(RECENTS_KEY);
      if (stored) {
        setRecents(JSON.parse(stored));
      }
    } catch (error) {
      console.error('Load recents error', error);
    }
  };

  const saveRecent = async (term: string) => {
    if (!term.trim()) return;
    const value = term.trim();
    const next = [value, ...recents.filter((r) => r !== value)].slice(0, MAX_RECENTS);
    setRecents(next);
    try {
      await AsyncStorage.setItem(RECENTS_KEY, JSON.stringify(next));
    } catch (error) {
      console.error('Save recents error', error);
    }
  };

  const fetchSimilar = async () => {
    setLoading(true);
    try {
      const similarRes = await api.get(API_ENDPOINTS.SOCIAL.SIMILAR);
      const similarUsers: SimilarUser[] = (similarRes.data.users || []).map((row: any) => ({
        id: row.user.id,
        username: row.user.username,
        displayName: row.user.displayName,
        avatarUrl: row.user.avatarUrl,
        bio: row.user.bio,
        matchScore: row.matchScore,
        overlapCount: row.overlapCount,
        sharedApps: row.sharedApps,
        isFollowing: Boolean(row.isFollowing),
        isFollowRequested: Boolean(row.isFollowRequested),
      }));
      setUsers(similarUsers);
    } catch (error) {
      console.error('Similar users load error', error);
      Alert.alert('Error', 'Unable to load similar people');
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter((user) => {
    if (!query.trim()) return true;
    const value = query.toLowerCase();
    return (
      user.displayName?.toLowerCase().includes(value) ||
      user.username?.toLowerCase().includes(value) ||
      (user.bio || '').toLowerCase().includes(value)
    );
  });

  const onChangeQuery = (text: string) => {
    setQuery(text);
    saveRecent(text);
  };

  const handleFollowToggle = async (user: SimilarUser) => {
    if (!user?.id) return;
    const targetId = user.id;
    const currentlyFollowing = Boolean(user.isFollowing);
    const currentlyRequested = Boolean(user.isFollowRequested);
    setPendingIds((prev) => new Set(prev).add(targetId));

    try {
      if (currentlyFollowing || currentlyRequested) {
        await api.delete(API_ENDPOINTS.SOCIAL.UNFOLLOW(targetId));
        setUsers((prev) =>
          prev.map((item) =>
            item.id === targetId ? { ...item, isFollowing: false, isFollowRequested: false } : item
          )
        );
      } else {
        const response = await api.post(API_ENDPOINTS.SOCIAL.FOLLOW(targetId));
        setUsers((prev) =>
          prev.map((item) =>
            item.id === targetId
              ? {
                  ...item,
                  isFollowing: !response.data.requestPending,
                  isFollowRequested: Boolean(response.data.requestPending),
                }
              : item
          )
        );
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to update follow status');
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(targetId);
        return next;
      });
    }
  };

  const renderRecentChips = () =>
    recents.length > 0 && !query.trim() ? (
      <View style={styles.recentsRow}>
        {recents.map((recent) => (
          <TouchableOpacity key={recent} style={styles.recentChip} onPress={() => onChangeQuery(recent)}>
            <Text style={styles.recentChipText}>{recent}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[styles.recentChip, styles.recentClear]}
          onPress={async () => {
            setRecents([]);
            await AsyncStorage.removeItem(RECENTS_KEY);
          }}
        >
          <Text style={[styles.recentChipText, styles.recentClearText]}>Clear</Text>
        </TouchableOpacity>
      </View>
    ) : null;

  const renderUser = ({ item }: { item: SimilarUser }) => {
    const buttonText = item.isFollowing ? 'Following' : item.isFollowRequested ? 'Requested' : 'Follow';
    const avatarSource = getImageSource(item.avatarUrl);

    return (
      <TouchableOpacity
        style={styles.userCard}
        onPress={() => navigation.navigate('UserProfile', { username: item.username })}
      >
        <View style={styles.userMain}>
          {avatarSource ? (
            <Image source={{ uri: avatarSource }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarInitial}>{item.displayName?.[0]?.toUpperCase() || '?'}</Text>
            </View>
          )}
          <View style={styles.userCopy}>
            <Text style={styles.userName}>{item.displayName}</Text>
            <Text style={styles.userHandle}>@{item.username}</Text>
            <View style={styles.metricsRow}>
              <View style={styles.metricPill}>
                <Text style={styles.metricText}>Match {item.matchScore ?? 85}%</Text>
              </View>
              {typeof item.overlapCount === 'number' && (
                <Text style={styles.sharedCount}>{item.overlapCount} shared apps</Text>
              )}
            </View>
            {item.sharedApps?.length ? (
              <Text style={styles.sharedApps} numberOfLines={1}>
                Shared: {item.sharedApps.slice(0, 3).join(', ')}
              </Text>
            ) : null}
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.followButton,
            (item.isFollowing || item.isFollowRequested) && styles.followButtonActive,
            pendingIds.has(item.id) && styles.followButtonDisabled,
          ]}
          onPress={() => handleFollowToggle(item)}
          disabled={pendingIds.has(item.id)}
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
    );
  };

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={filteredUsers}
      renderItem={renderUser}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <>
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroBadge}>
                <AppIcon name="people" size={18} color={colors.white} />
              </View>
              <Text style={styles.heroKicker}>PEOPLE DISCOVERY</Text>
            </View>
            <Text style={styles.heroTitle}>Find your closest overlaps</Text>
            <Text style={styles.heroSubtitle}>
              Discover people with matching app behavior, not just matching bios.
            </Text>

            <View style={styles.searchBar}>
              <AppIcon name="search-outline" size={18} color={colors.textSoft} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search people like you"
                placeholderTextColor={colors.textSoft}
                value={query}
                onChangeText={onChangeQuery}
              />
            </View>

            {renderRecentChips()}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>People</Text>
            <Text style={styles.sectionHint}>{filteredUsers.length} matches</Text>
          </View>

          {loading && (
            <View style={styles.loadingBox}>
              <Text style={styles.loadingText}>Loading matches...</Text>
            </View>
          )}

          {filteredUsers.length === 0 && !loading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No similar people yet</Text>
              <Text style={styles.emptyText}>Try a different search or wait for more app overlap.</Text>
            </View>
          ) : null}
        </>
      }
      ListFooterComponent={<View style={{ height: spacing.xs }} />}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xl,
  },
  hero: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginTop: spacing.sm,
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
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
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
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  searchBar: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.backgroundElevated,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    flex: 1,
    minHeight: 48,
    color: colors.text,
    fontSize: typography.body,
  },
  recentsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  recentChip: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  recentChipText: {
    color: colors.text,
    fontWeight: '600',
    fontSize: typography.bodySm,
  },
  recentClear: {
    backgroundColor: colors.primarySoft,
  },
  recentClearText: {
    color: colors.primary,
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
  loadingBox: {
    paddingVertical: spacing.md,
  },
  loadingText: {
    color: colors.textMuted,
  },
  userCard: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    ...shadows.soft,
  },
  userMain: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
  },
  avatarFallback: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  avatarInitial: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: typography.h3,
  },
  userCopy: {
    flex: 1,
  },
  userName: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  userHandle: {
    color: colors.textSoft,
    marginTop: 2,
    fontSize: typography.bodySm,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    flexWrap: 'wrap',
  },
  metricPill: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  metricText: {
    color: colors.accent,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  sharedCount: {
    color: colors.textMuted,
    fontSize: typography.bodySm,
  },
  sharedApps: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.bodySm,
  },
  followButton: {
    marginTop: spacing.md,
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    backgroundColor: colors.text,
  },
  followButtonActive: {
    backgroundColor: colors.primarySoft,
  },
  followButtonDisabled: {
    opacity: 0.6,
  },
  followButtonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: typography.bodySm,
  },
  followButtonTextActive: {
    color: colors.primary,
  },
  emptyState: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginTop: spacing.md,
    alignItems: 'center',
  },
  emptyTitle: {
    color: colors.text,
    fontWeight: '700',
    fontSize: typography.h3,
  },
  emptyText: {
    color: colors.textMuted,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
});
