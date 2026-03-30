import React, { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AppIcon from '../../components/AppIcon';

import api from '../../services/api';
import { API_ENDPOINTS } from '../../config/api';
import FollowingFeed from '../../components/FollowingFeed';
import NewAppPrompt from '../../components/NewAppPrompt';
import { getStoredUserId } from '../../services/authStorage';
import { detectNewApps, getAppCache, saveAppCache } from '../../utils/appCache';
import { getInstalledApps } from '../../utils/appScanner';
import { FEATURE_FLAGS } from '../../config/features';
import { shouldHideAndroidSelectionPackage } from '../../utils/appSelectionFilters';
import { getImageSource } from '../../utils/iconHelpers';
import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

interface NewApp {
  packageName: string;
  appName: string;
  appIcon?: string;
  platform: string;
}

type TabType = 'following' | 'explore';

export default function FeedScreen({ navigation }: any) {
  const [activeTab, setActiveTab] = useState<TabType>('following');
  const [newApps, setNewApps] = useState<NewApp[]>([]);
  const [showNewAppPrompt, setShowNewAppPrompt] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [trendingApps, setTrendingApps] = useState<any[]>([]);
  const [discoverUsers, setDiscoverUsers] = useState<any[]>([]);

  useEffect(() => {
    checkForNewApps();
    loadExploreContent();
  }, []);

  const checkForNewApps = async () => {
    if (!FEATURE_FLAGS.enableDeviceScan) {
      return;
    }

    try {
      const userId = await getStoredUserId();
      if (!userId) return;

      const cachedPackageNames = await getAppCache(userId);
      const installedApps = await getInstalledApps();
      const eligibleInstalledApps = installedApps.filter(
        (app) => app.platform !== 'android' || !shouldHideAndroidSelectionPackage(app.packageName)
      );
      const currentPackageNames = eligibleInstalledApps.map((app) => app.packageName);

      const newPackageNames = detectNewApps(currentPackageNames, cachedPackageNames);
      const discoveredApps = eligibleInstalledApps.filter((app) => newPackageNames.includes(app.packageName));

      if (discoveredApps.length > 0) {
        setNewApps(discoveredApps);
        setShowNewAppPrompt(true);
      }

      await saveAppCache(userId, currentPackageNames.length ? currentPackageNames : cachedPackageNames);
    } catch (error) {
      console.error('Check new apps error:', error);
    }
  };

  const handleNewAppsConfirm = async (selectedPackageNames: string[]) => {
    try {
      if (selectedPackageNames.length > 0) {
        const selectedApps = newApps
          .filter((app) => selectedPackageNames.includes(app.packageName))
          .map((app) => ({
            ...app,
            isVisible: true,
          }));

        await api.post(API_ENDPOINTS.APPS.SELECT, {
          apps: selectedApps,
        });
      }

      setShowNewAppPrompt(false);
      setNewApps([]);
    } catch (error) {
      console.error('Update new apps visibility error:', error);
    }
  };

  const handleNewAppsDismiss = () => {
    setShowNewAppPrompt(false);
    setNewApps([]);
  };

  const loadExploreContent = async () => {
    try {
      const [trendingRes, discoverRes] = await Promise.all([
        api.get(API_ENDPOINTS.APPS.TRENDING),
        api.get(API_ENDPOINTS.SOCIAL.DISCOVER),
      ]);
      setTrendingApps(trendingRes.data.apps || []);
      setDiscoverUsers(discoverRes.data.users || []);
    } catch (error) {
      console.error('Explore load error', error);
    }
  };

  const filteredTrending = trendingApps.filter(
    (app) =>
      !searchQuery.trim() ||
      app.appName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.packageName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredDiscoverUsers = discoverUsers.filter((user) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      user.displayName?.toLowerCase().includes(query) ||
      user.username?.toLowerCase().includes(query) ||
      (user.bio || '').toLowerCase().includes(query)
    );
  });

  const renderHeader = () => (
    <View style={styles.headerShell}>
      <View style={styles.heroCard}>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.kicker}>LIVE APP GRAPH</Text>
            <Text style={styles.heroTitle}>What your circle keeps</Text>
          </View>
          <TouchableOpacity style={styles.settingsButton} onPress={() => navigation.navigate('Settings')}>
            <AppIcon name="options-outline" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>
        <Text style={styles.heroSubtitle}>
          Follow real installs, not app-store rankings.
        </Text>

        <View style={styles.searchBar}>
          <AppIcon name="search-outline" size={18} color={colors.textSoft} />
          <TextInput
            style={styles.searchInput}
            placeholder={activeTab === 'explore' ? 'Search apps and people' : 'Search your network'}
            placeholderTextColor={colors.textSoft}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <AppIcon name="close-outline" size={18} color={colors.textSoft} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.segmentedControl}>
          <TouchableOpacity
            style={[styles.segmentButton, activeTab === 'following' && styles.segmentButtonActive]}
            onPress={() => setActiveTab('following')}
          >
            <Text style={[styles.segmentButtonText, activeTab === 'following' && styles.segmentButtonTextActive]}>
              Following
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentButton, activeTab === 'explore' && styles.segmentButtonActive]}
            onPress={() => setActiveTab('explore')}
          >
            <Text style={[styles.segmentButtonText, activeTab === 'explore' && styles.segmentButtonTextActive]}>
              Explore
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderExplore = () => (
    <View style={styles.exploreSection}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Trending now</Text>
        <Text style={styles.sectionHint}>{filteredTrending.length} apps moving</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.trendingRow}
      >
        {filteredTrending.map((app) => {
          const iconSource = getImageSource(app.appIcon);
          return (
            <TouchableOpacity
              key={app.packageName}
              style={styles.appCard}
              onPress={() =>
                navigation.navigate('AppDetail', {
                  packageName: app.packageName,
                  appName: app.appName,
                })
              }
            >
              <View style={styles.appCardHeader}>
                {iconSource ? (
                  <Image source={{ uri: iconSource }} style={styles.appCardIcon} />
                ) : (
                  <View style={styles.appCardIconFallback}>
                    <Text style={styles.appCardInitial}>{app.appName?.[0]?.toUpperCase()}</Text>
                  </View>
                )}
                <View style={styles.appCountPill}>
                  <Text style={styles.appCountText}>{app.installCount} shared</Text>
                </View>
              </View>
              <Text style={styles.appCardName} numberOfLines={1}>
                {app.appName}
              </Text>
              <Text style={styles.appCardMeta} numberOfLines={1}>
                {app.category || app.packageName}
              </Text>
            </TouchableOpacity>
          );
        })}

        {!filteredTrending.length && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyCardTitle}>No matches</Text>
            <Text style={styles.emptyCardCopy}>Try a broader query.</Text>
          </View>
        )}
      </ScrollView>

      <View style={[styles.sectionHeader, styles.peopleHeader]}>
        <Text style={styles.sectionTitle}>People to watch</Text>
        <Text style={styles.sectionHint}>{filteredDiscoverUsers.length} suggestions</Text>
      </View>

      {filteredDiscoverUsers.map((user) => {
        const avatarSource = getImageSource(user.avatarUrl);
        return (
          <TouchableOpacity
            key={user.id}
            style={styles.personCard}
            onPress={() => navigation.navigate('UserProfile', { username: user.username })}
          >
            <View style={styles.personCardMain}>
              {avatarSource ? (
                <Image source={{ uri: avatarSource }} style={styles.personAvatar} />
              ) : (
                <View style={styles.personAvatarFallback}>
                  <Text style={styles.personAvatarInitial}>
                    {user.displayName?.[0]?.toUpperCase() || '?'}
                  </Text>
                </View>
              )}
              <View style={styles.personCopy}>
                <Text style={styles.personName}>{user.displayName}</Text>
                <Text style={styles.personHandle}>@{user.username}</Text>
                {user.bio ? (
                  <Text style={styles.personBio} numberOfLines={1}>
                    {user.bio}
                  </Text>
                ) : (
                  <Text style={styles.personBio}>{user.appsCount || 0} visible apps</Text>
                )}
              </View>
            </View>
            <View style={styles.viewPill}>
              <Text style={styles.viewPillText}>View</Text>
            </View>
          </TouchableOpacity>
        );
      })}

      {!filteredDiscoverUsers.length && (
        <View style={styles.emptyInline}>
          <Text style={styles.emptyInlineText}>No people match this search yet.</Text>
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      {activeTab === 'following' ? (
        <FollowingFeed
          navigation={navigation}
          onRefreshStart={checkForNewApps}
          ListHeaderComponent={renderHeader()}
          searchQuery={searchQuery}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {renderHeader()}
          {renderExplore()}
        </ScrollView>
      )}

      <NewAppPrompt
        visible={showNewAppPrompt}
        apps={newApps}
        onConfirm={handleNewAppsConfirm}
        onDismiss={handleNewAppsDismiss}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: 36,
  },
  headerShell: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.card,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  kicker: {
    fontSize: typography.caption,
    letterSpacing: 1.4,
    fontWeight: '700',
    color: colors.textSoft,
  },
  heroTitle: {
    fontSize: typography.h1,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.xs,
  },
  heroSubtitle: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  settingsButton: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    marginTop: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    minHeight: 48,
    color: colors.text,
    fontSize: typography.body,
  },
  segmentedControl: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: 4,
  },
  segmentButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  segmentButtonActive: {
    backgroundColor: colors.text,
  },
  segmentButtonText: {
    color: colors.textMuted,
    fontSize: typography.bodySm,
    fontWeight: '700',
  },
  segmentButtonTextActive: {
    color: colors.white,
  },
  exploreSection: {
    paddingHorizontal: layout.screenPadding,
  },
  sectionHeader: {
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
    fontSize: typography.bodySm,
    color: colors.textSoft,
  },
  trendingRow: {
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  appCard: {
    width: 210,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    ...shadows.soft,
  },
  appCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  appCardIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
  },
  appCardIconFallback: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appCardInitial: {
    fontSize: typography.h2,
    fontWeight: '700',
    color: colors.primary,
  },
  appCountPill: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  appCountText: {
    color: colors.warning,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  appCardName: {
    marginTop: spacing.md,
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  appCardMeta: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.bodySm,
  },
  emptyCard: {
    width: 210,
    borderRadius: radius.xl,
    padding: spacing.lg,
    backgroundColor: colors.surfaceMuted,
    justifyContent: 'center',
  },
  emptyCardTitle: {
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  emptyCardCopy: {
    marginTop: spacing.xs,
    color: colors.textMuted,
  },
  peopleHeader: {
    marginTop: spacing.lg,
  },
  personCard: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...shadows.soft,
  },
  personCardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
    paddingRight: spacing.sm,
  },
  personAvatar: {
    width: 54,
    height: 54,
    borderRadius: 18,
  },
  personAvatarFallback: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  personAvatarInitial: {
    color: colors.primary,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  personCopy: {
    flex: 1,
  },
  personName: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  personHandle: {
    color: colors.textSoft,
    fontSize: typography.bodySm,
    marginTop: 2,
  },
  personBio: {
    color: colors.textMuted,
    fontSize: typography.bodySm,
    marginTop: spacing.xs,
  },
  viewPill: {
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: colors.primarySoft,
  },
  viewPillText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: typography.bodySm,
  },
  emptyInline: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  emptyInlineText: {
    color: colors.textSoft,
  },
});
