import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppIcon from '../../components/AppIcon';

import api from '../../services/api';
import { API_ENDPOINTS } from '../../config/api';
import { FEATURE_FLAGS } from '../../config/features';
import { useOwnProfile } from '../../context/ProfileContext';
import { getImageSource } from '../../utils/iconHelpers';
import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

const formatCount = (count: number) => {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return `${count}`;
};

export default function ProfileScreen({ route, navigation }: any) {
  const usernameParam = route?.params?.username;
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<any>(null);
  const [userInfo, setUserInfo] = useState<any>(null);
  const [apps, setApps] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isFollowRequested, setIsFollowRequested] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const { ownProfile, ownCollections, isLoading: ownProfileLoading, refreshOwnProfile } = useOwnProfile();

  const isOwnProfile = !usernameParam;
  const targetUsername = usernameParam ?? ownProfile?.user?.username ?? userInfo?.username;

  const fetchProfile = async () => {
    if (isOwnProfile) {
      await refreshOwnProfile();
      return;
    }

    try {
      const response = usernameParam
        ? await api.get(API_ENDPOINTS.PROFILE.USER(usernameParam))
        : await api.get(API_ENDPOINTS.PROFILE.ME);
      const loadedProfile = response.data.profile;

      setProfile(loadedProfile);
      setUserInfo(response.data.user);
      setApps(response.data.apps || []);
      setIsFollowing(Boolean(loadedProfile?.isFollowing));
      setIsFollowRequested(Boolean(loadedProfile?.isFollowRequested));

      const shouldLoadCollections =
        !loadedProfile?.isPrivate || !usernameParam || Boolean(loadedProfile?.isFollowing);

      if (!shouldLoadCollections) {
        setCollections([]);
      } else {
        try {
          const collectionsResponse = usernameParam
            ? await api.get(API_ENDPOINTS.COLLECTIONS.USER(usernameParam))
            : await api.get(API_ENDPOINTS.COLLECTIONS.MY);
          setCollections(collectionsResponse.data.collections || []);
        } catch (error) {
          console.warn('Collections load error', error);
          setCollections([]);
        }
      }
    } catch (error) {
      console.error('Load profile error', error);
      Alert.alert('Error', 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [isOwnProfile, refreshOwnProfile, usernameParam])
  );

  const navigateFollowers = (type: 'followers' | 'following') => {
    const currentProfile = isOwnProfile ? ownProfile?.profile : profile;
    if (!currentProfile) return;
    navigation.navigate('FollowersList', {
      username: usernameParam ? targetUsername : undefined,
      type,
    });
  };

  const handleFollowToggle = async () => {
    const targetId = userInfo?.id ?? profile?.userId ?? profile?.id;
    if (!targetId) return;
    setActionLoading(true);
    try {
      if (isFollowing || isFollowRequested) {
        await api.delete(API_ENDPOINTS.SOCIAL.UNFOLLOW(targetId));
        setIsFollowing(false);
        setIsFollowRequested(false);
        setProfile((prev: any) =>
          prev && isFollowing
            ? { ...prev, followersCount: Math.max(0, (prev.followersCount || 0) - 1) }
            : prev
        );
      } else {
        const response = await api.post(API_ENDPOINTS.SOCIAL.FOLLOW(targetId));
        const requestPending = Boolean(response.data.requestPending);
        setIsFollowing(!requestPending);
        setIsFollowRequested(requestPending);
        if (!requestPending) {
          setProfile((prev: any) =>
            prev ? { ...prev, followersCount: (prev.followersCount || 0) + 1 } : prev
          );
        }
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to update follow status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleLinkPress = (url?: string | null) => {
    if (!url) return;
    Linking.openURL(url).catch(() => Alert.alert('Error', 'Unable to open link'));
  };

  const currentProfile = isOwnProfile ? ownProfile?.profile : profile;
  const currentApps = isOwnProfile ? ownProfile?.apps || [] : apps;
  const currentCollections = isOwnProfile ? ownCollections : collections;
  const currentLoading = isOwnProfile ? ownProfileLoading && !ownProfile : loading;
  const emptyOwnAppsCopy = FEATURE_FLAGS.enableDeviceScan
    ? 'Scan your Android device or make selected apps visible to build your public stack.'
    : 'Pick apps from the catalog and make them visible to build your public stack.';

  if (currentLoading || !currentProfile) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const avatarSource = getImageSource(currentProfile.avatarUrl);
  const followButtonLabel = isFollowing ? 'Following' : isFollowRequested ? 'Requested' : 'Follow';
  const showPrivateNotice = currentProfile.isPrivate && !isOwnProfile && !isFollowing;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: 120 + insets.bottom }]}
    >
      <View style={styles.topBar}>
        {usernameParam ? (
          <TouchableOpacity style={styles.navButton} onPress={() => navigation.goBack()}>
            <AppIcon name="chevron-back" size={20} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.navButtonPlaceholder} />
        )}
        <Text style={styles.navTitle}>{targetUsername ?? currentProfile.displayName}</Text>
        {isOwnProfile ? (
          <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate('Settings')}>
            <AppIcon name="options-outline" size={20} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.navButtonPlaceholder} />
        )}
      </View>

      <View style={styles.heroCard}>
        <Text style={styles.profileKicker}>{isOwnProfile ? 'YOUR PUBLIC STACK' : 'PROFILE'}</Text>

        <View style={styles.identityRow}>
          <View style={styles.avatarShell}>
            {avatarSource ? (
              <Image source={{ uri: avatarSource }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>
                  {currentProfile.displayName?.[0]?.toUpperCase() || 'A'}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.identityCopy}>
            <Text style={styles.displayName}>{currentProfile.displayName}</Text>
            {targetUsername ? <Text style={styles.username}>@{targetUsername}</Text> : null}
            {currentProfile.bio ? (
              <Text style={styles.bio}>{currentProfile.bio}</Text>
            ) : (
              <Text style={styles.bioMuted}>No bio yet.</Text>
            )}
          </View>
        </View>

        {currentProfile.links?.length > 0 && (
          <View style={styles.linksRow}>
            {currentProfile.links.map((link: any) => (
              <TouchableOpacity
                key={link.id}
                style={styles.linkChip}
                onPress={() => handleLinkPress(link.url)}
              >
                <Text style={styles.linkChipText}>{link.label || link.platform}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={styles.statsRow}>
          <TouchableOpacity style={styles.statCard} onPress={() => navigateFollowers('following')}>
            <Text style={styles.statValue}>{formatCount(currentProfile.followingCount || 0)}</Text>
            <Text style={styles.statLabel}>Following</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.statCard} onPress={() => navigateFollowers('followers')}>
            <Text style={styles.statValue}>{formatCount(currentProfile.followersCount || 0)}</Text>
            <Text style={styles.statLabel}>Followers</Text>
          </TouchableOpacity>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{formatCount(currentApps.length)}</Text>
            <Text style={styles.statLabel}>Apps</Text>
          </View>
        </View>

        {isOwnProfile ? (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionButton, styles.actionButtonPrimary]}
              onPress={() => navigation.navigate('ManageApps')}
            >
              <Text style={styles.actionButtonPrimaryText}>Manage apps</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.actionButtonSecondary]}
              onPress={() => navigation.navigate('EditProfile')}
            >
              <Text style={styles.actionButtonSecondaryText}>Edit profile</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[
              styles.followButton,
              (isFollowing || isFollowRequested) && styles.followButtonActive,
              actionLoading && styles.followButtonDisabled,
            ]}
            onPress={handleFollowToggle}
            disabled={actionLoading}
          >
            <Text
              style={[
                styles.followButtonText,
                (isFollowing || isFollowRequested) && styles.followButtonTextActive,
              ]}
            >
              {followButtonLabel}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {currentCollections.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Stacks</Text>
            <Text style={styles.sectionHint}>{currentCollections.length} collections</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.collectionRow}>
            {currentCollections.map((collection) => (
              <TouchableOpacity
                key={collection.id}
                style={styles.collectionCard}
                onPress={() =>
                  navigation.navigate('CollectionDetail', { id: collection.id, title: collection.title })
                }
              >
                <Text style={styles.collectionTitle} numberOfLines={1}>
                  {collection.title}
                </Text>
                {collection.description ? (
                  <Text style={styles.collectionDescription} numberOfLines={2}>
                    {collection.description}
                  </Text>
                ) : (
                  <Text style={styles.collectionDescription}>Curated app set</Text>
                )}
                <View style={styles.collectionMeta}>
                  <Text style={styles.collectionBadge}>
                    {collection.appCount ?? collection.apps?.length ?? 0} apps
                  </Text>
                  <Text style={[styles.collectionBadge, !collection.isPublic && styles.collectionBadgeMuted]}>
                    {collection.isPublic ? 'Public' : 'Private'}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Visible apps</Text>
          <Text style={styles.sectionHint}>{currentApps.length} shown</Text>
        </View>

        {showPrivateNotice ? (
          <View style={styles.noticeCard}>
            <Text style={styles.noticeTitle}>This profile is private</Text>
            <Text style={styles.noticeText}>
              {isFollowRequested ? 'Your request is pending approval.' : 'Follow to see visible apps.'}
            </Text>
          </View>
        ) : currentApps.length ? (
          <View style={styles.appGrid}>
            {currentApps.map((app, index) => {
              const iconSource = getImageSource(app.appIcon);
              return (
                <TouchableOpacity
                  key={app.id || `${app.packageName}-${index}`}
                  style={styles.appTile}
                  onPress={() =>
                    navigation.navigate('AppDetail', {
                      packageName: app.packageName,
                      appName: app.appName,
                    })
                  }
                >
                  <View style={styles.appTileShell}>
                    {iconSource ? (
                      <Image source={{ uri: iconSource }} style={styles.appTileImage} />
                    ) : (
                      <View style={styles.appTileFallback}>
                        <Text style={styles.appTileInitial}>{app.appName?.[0]?.toUpperCase()}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.appTileName} numberOfLines={1}>
                    {app.appName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <View style={styles.noticeCard}>
            <Text style={styles.noticeTitle}>
              {currentProfile.showApps ? 'No apps visible yet' : 'Apps are hidden'}
            </Text>
            <Text style={styles.noticeText}>
              {isOwnProfile
                ? emptyOwnAppsCopy
                : 'Nothing is public on this profile right now.'}
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: 140,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  topBar: {
    marginTop: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadows.soft,
  },
  navButtonPlaceholder: {
    width: 40,
    height: 40,
  },
  navTitle: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  heroCard: {
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.card,
  },
  profileKicker: {
    fontSize: typography.caption,
    color: colors.textSoft,
    letterSpacing: 1.4,
    fontWeight: '700',
  },
  identityRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  avatarShell: {
    width: 110,
    height: 110,
    borderRadius: 34,
    padding: 4,
    backgroundColor: colors.primarySoft,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
  },
  avatarFallback: {
    flex: 1,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
  },
  avatarInitial: {
    color: colors.white,
    fontSize: typography.display,
    fontWeight: '700',
  },
  identityCopy: {
    flex: 1,
  },
  displayName: {
    fontSize: typography.h1,
    fontWeight: '700',
    color: colors.text,
  },
  username: {
    marginTop: 2,
    fontSize: typography.body,
    color: colors.textSoft,
  },
  bio: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  bioMuted: {
    marginTop: spacing.sm,
    color: colors.textSoft,
    fontSize: typography.body,
  },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  linkChip: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  linkChipText: {
    color: colors.text,
    fontSize: typography.bodySm,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.backgroundElevated,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  statValue: {
    fontSize: typography.h3,
    fontWeight: '700',
    color: colors.text,
  },
  statLabel: {
    marginTop: 4,
    color: colors.textSoft,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: radius.lg,
    alignItems: 'center',
  },
  actionButtonPrimary: {
    backgroundColor: colors.text,
  },
  actionButtonSecondary: {
    backgroundColor: colors.surfaceMuted,
  },
  actionButtonPrimaryText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: typography.bodySm,
  },
  actionButtonSecondaryText: {
    color: colors.text,
    fontWeight: '700',
    fontSize: typography.bodySm,
  },
  followButton: {
    marginTop: spacing.xl,
    backgroundColor: colors.text,
    borderRadius: radius.lg,
    paddingVertical: 13,
    alignItems: 'center',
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
  section: {
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.h3,
    fontWeight: '700',
    color: colors.text,
  },
  sectionHint: {
    fontSize: typography.bodySm,
    color: colors.textSoft,
  },
  collectionRow: {
    gap: spacing.md,
    paddingRight: spacing.sm,
  },
  collectionCard: {
    width: 220,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    ...shadows.soft,
  },
  collectionTitle: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  collectionDescription: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.bodySm,
    lineHeight: 18,
  },
  collectionMeta: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  collectionBadge: {
    backgroundColor: colors.surfaceMuted,
    color: colors.text,
    fontSize: typography.caption,
    fontWeight: '700',
    borderRadius: radius.pill,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  collectionBadgeMuted: {
    backgroundColor: colors.primarySoft,
    color: colors.primary,
  },
  appGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  appTile: {
    width: '30%',
    alignItems: 'center',
  },
  appTileShell: {
    width: 74,
    height: 74,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadows.soft,
  },
  appTileImage: {
    width: 68,
    height: 68,
    borderRadius: 20,
  },
  appTileFallback: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  appTileInitial: {
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  appTileName: {
    marginTop: spacing.sm,
    color: colors.text,
    fontSize: typography.bodySm,
    fontWeight: '600',
    textAlign: 'center',
  },
  noticeCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.soft,
  },
  noticeTitle: {
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  noticeText: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
});
