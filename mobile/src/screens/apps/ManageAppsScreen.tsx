import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AppIcon from '../../components/AppIcon';
import api from '../../services/api';
import { API_ENDPOINTS } from '../../config/api';
import { FEATURE_FLAGS } from '../../config/features';
import { useOwnProfile } from '../../context/ProfileContext';
import { InstalledAppsService, InstalledApp } from '../../services/InstalledAppsService';
import { getImageSource } from '../../utils/iconHelpers';
import { shouldHideAndroidSelectionPackage } from '../../utils/appSelectionFilters';
import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

type TabKey = 'visible' | 'hidden';

type ManagedApp = {
  id?: string;
  packageName: string;
  appName: string;
  appIcon?: string | null;
  isVisible: boolean;
  platform: string;
  installedAt?: string;
};

type CatalogApp = {
  packageName: string;
  appName: string;
  displayName: string;
  appIcon?: string | null;
  iconUrl?: string | null;
  category?: string | null;
  description?: string | null;
  developer?: string | null;
  isSelected?: boolean;
  isVisible?: boolean;
  platform: string;
};

type CatalogGroup = {
  key: string;
  title: string;
  subtitle: string;
  apps: CatalogApp[];
};

const matchesQuery = (query: string, values: Array<string | undefined | null>) => {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  return values.some((value) => value?.toLowerCase().includes(normalized));
};

export default function ManageAppsScreen({ navigation }: any) {
  const [apps, setApps] = useState<ManagedApp[]>([]);
  const [detectedApps, setDetectedApps] = useState<InstalledApp[]>([]);
  const [featuredGroups, setFeaturedGroups] = useState<CatalogGroup[]>([]);
  const [catalogSearchResults, setCatalogSearchResults] = useState<CatalogApp[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('visible');
  const [updating, setUpdating] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState<Set<string>>(new Set());
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const { refreshOwnProfile } = useOwnProfile();

  const canUseDeviceScan = FEATURE_FLAGS.enableDeviceScan && Platform.OS === 'android';
  const useCatalogFlow = !canUseDeviceScan;
  const selectedPackageNames = new Set(apps.map((app) => app.packageName));
  const filteredManagedApps = apps
    .filter((app) => (activeTab === 'visible' ? app.isVisible : !app.isVisible))
    .filter((app) => !shouldHideAndroidSelectionPackage(app.packageName))
    .filter((app) => matchesQuery(searchQuery, [app.appName, app.packageName]));

  const filteredDetectedApps = detectedApps
    .filter((app) => !selectedPackageNames.has(app.packageName))
    .filter((app) => !shouldHideAndroidSelectionPackage(app.packageName))
    .filter((app) => matchesQuery(searchQuery, [app.appName, app.packageName]));

  const showingCatalogSearch = useCatalogFlow && searchQuery.trim().length >= 2;

  useEffect(() => {
    void loadApps();
    if (useCatalogFlow) {
      void loadCatalogFeatured();
    } else {
      setInfoMessage('Android scans stay on your phone until you decide which apps Appstalker should track.');
    }
  }, []);

  useEffect(() => {
    if (!useCatalogFlow) {
      return;
    }

    const term = searchQuery.trim();
    if (term.length < 2) {
      setCatalogSearchResults([]);
      return;
    }

    const timeout = setTimeout(() => {
      void loadCatalogSearch(term);
    }, 250);

    return () => clearTimeout(timeout);
  }, [searchQuery, useCatalogFlow]);

  const loadApps = async () => {
    try {
      setLoading(true);
      const response = await api.get(API_ENDPOINTS.APPS.ME);
      setApps(response.data.apps || []);
    } catch (error) {
      console.error('Load apps error:', error);
      setInfoMessage('Unable to load your app list right now.');
    } finally {
      setLoading(false);
    }
  };

  const loadCatalogFeatured = async () => {
    try {
      setCatalogLoading(true);
      const response = await api.get(API_ENDPOINTS.APPS.CATALOG_FEATURED);
      setFeaturedGroups(response.data.groups || []);
    } catch (error) {
      console.error('Load featured catalog error:', error);
      setInfoMessage('The curated catalog could not be loaded.');
    } finally {
      setCatalogLoading(false);
    }
  };

  const loadCatalogSearch = async (term: string) => {
    try {
      setCatalogLoading(true);
      const response = await api.get(API_ENDPOINTS.APPS.CATALOG_SEARCH(term));
      setCatalogSearchResults(response.data.apps || []);
    } catch (error) {
      console.error('Catalog search error:', error);
      setCatalogSearchResults([]);
    } finally {
      setCatalogLoading(false);
    }
  };

  const refreshCatalogState = async () => {
    if (!useCatalogFlow) {
      return;
    }

    if (searchQuery.trim().length >= 2) {
      await loadCatalogSearch(searchQuery.trim());
    } else {
      await loadCatalogFeatured();
    }
  };

  const runDeviceScan = async () => {
    if (!canUseDeviceScan) {
      return;
    }

    try {
      setSyncing(true);
      const installedApps = await InstalledAppsService.getInstalledApps();
      const selectedPackages = new Set(apps.map((app) => app.packageName));
      const nextDetectedApps = installedApps
        .filter((app) => !selectedPackages.has(app.packageName))
        .filter((app) => !shouldHideAndroidSelectionPackage(app.packageName))
        .sort((a, b) => a.appName.localeCompare(b.appName));

      setDetectedApps(nextDetectedApps);
      setInfoMessage(
        nextDetectedApps.length > 0
          ? `${installedApps.length} apps scanned locally. ${nextDetectedApps.length} apps are ready for review.`
          : 'Your current Android apps are already reflected in Appstalker.'
      );
    } catch (error) {
      console.error('Device scan error:', error);
      setInfoMessage('The Android scan did not complete. Please try again.');
    } finally {
      setSyncing(false);
    }
  };

  const confirmAndScan = () => {
    Alert.alert(
      'Scan Android apps?',
      'Appstalker reads the installed list locally, then waits for your selection before saving anything to your profile.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Scan now', onPress: () => void runDeviceScan() },
      ]
    );
  };

  const saveSelectedApp = async (app: InstalledApp | CatalogApp, isVisible = false) => {
    const packageName = app.packageName;
    const appLabel = 'displayName' in app ? app.displayName : app.appName;
    const appIcon = 'iconUrl' in app ? app.iconUrl : app.appIcon;
    setAdding((prev) => new Set(prev).add(packageName));

    try {
      const response = await api.post(API_ENDPOINTS.APPS.SELECT, {
        apps: [
          {
            packageName: app.packageName,
            appName: appLabel,
            appIcon: appIcon ?? null,
            platform: Platform.OS === 'ios' ? 'ios' : 'android',
            isVisible,
          },
        ],
      });

      setApps(response.data.apps || []);
      setDetectedApps((prev) => prev.filter((item) => item.packageName !== packageName));
      setInfoMessage(
        isVisible
          ? `${appLabel} is now part of your public stack.`
          : `${appLabel} was added privately. You can make it visible any time.`
      );
      await refreshOwnProfile({ silent: true });
      await refreshCatalogState();
    } catch (error: any) {
      console.error('Save selected app error:', error);
      Alert.alert('Unable to save app', error.response?.data?.error || 'Please try again.');
    } finally {
      setAdding((prev) => {
        const next = new Set(prev);
        next.delete(packageName);
        return next;
      });
    }
  };

  const toggleVisibility = async (app: ManagedApp) => {
    const packageName = app.packageName;
    const nextVisibility = !app.isVisible;

    setUpdating((prev) => new Set(prev).add(packageName));
    setApps((prev) =>
      prev.map((currentApp) =>
        currentApp.packageName === packageName ? { ...currentApp, isVisible: nextVisibility } : currentApp
      )
    );

    try {
      await api.post(API_ENDPOINTS.APPS.VISIBILITY_BULK, {
        updates: [{ packageName, isVisible: nextVisibility }],
      });
      setInfoMessage(
        nextVisibility
          ? `${app.appName} is now visible on your profile.`
          : `${app.appName} was moved back to your private list.`
      );
      await refreshOwnProfile({ silent: true });
      await refreshCatalogState();
    } catch (error) {
      console.error('Toggle visibility error:', error);
      setApps((prev) =>
        prev.map((currentApp) =>
          currentApp.packageName === packageName ? { ...currentApp, isVisible: app.isVisible } : currentApp
        )
      );
      Alert.alert('Unable to update visibility', 'Please try again.');
    } finally {
      setUpdating((prev) => {
        const next = new Set(prev);
        next.delete(packageName);
        return next;
      });
    }
  };

  const updateAllVisibility = async (targetVisibility: boolean) => {
    const candidates = apps.filter((app) => app.isVisible !== targetVisibility);
    if (!candidates.length) {
      return;
    }

    try {
      setUpdating(new Set(candidates.map((candidate) => candidate.packageName)));
      setApps((prev) =>
        prev.map((app) =>
          candidates.some((candidate) => candidate.packageName === app.packageName)
            ? { ...app, isVisible: targetVisibility }
            : app
        )
      );

      await api.post(API_ENDPOINTS.APPS.VISIBILITY_BULK, {
        updates: candidates.map((app) => ({
          packageName: app.packageName,
          isVisible: targetVisibility,
        })),
      });

      setInfoMessage(
        targetVisibility
          ? 'Your selected apps are now visible on your profile.'
          : 'Your selected apps were moved back to the private list.'
      );
      await refreshOwnProfile({ silent: true });
      await refreshCatalogState();
    } catch (error) {
      console.error('Bulk visibility update error:', error);
      await loadApps();
      Alert.alert('Unable to update apps', 'Please try again.');
    } finally {
      setUpdating(new Set());
    }
  };

  const renderAppAvatar = (appName: string, appIcon?: string | null) => {
    const iconSource = getImageSource(appIcon);

    if (iconSource) {
      return <Image source={{ uri: iconSource }} style={styles.appIcon} />;
    }

    return (
      <View style={styles.appIconFallback}>
        <Text style={styles.appIconInitial}>{appName[0]?.toUpperCase() || 'A'}</Text>
      </View>
    );
  };

  const renderManagedAppRow = (app: ManagedApp) => {
    const isBusy = updating.has(app.packageName);

    return (
      <View key={app.packageName} style={styles.listCard}>
        <View style={styles.listCardMain}>
          {renderAppAvatar(app.appName, app.appIcon)}
          <View style={styles.listCardCopy}>
            <Text style={styles.listCardTitle}>{app.appName}</Text>
            <Text style={styles.listCardMeta} numberOfLines={1}>
              {app.packageName}
            </Text>
          </View>
        </View>

        <View style={styles.toggleWrap}>
          {isBusy ? <ActivityIndicator size="small" color={colors.primary} /> : null}
          <Switch
            value={app.isVisible}
            onValueChange={() => void toggleVisibility(app)}
            disabled={isBusy}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor={colors.white}
          />
        </View>
      </View>
    );
  };

  const renderDetectedAppRow = (app: InstalledApp) => {
    const isBusy = adding.has(app.packageName);

    return (
      <View key={app.packageName} style={styles.listCard}>
        <View style={styles.listCardMain}>
          {renderAppAvatar(app.appName, app.appIcon)}
          <View style={styles.listCardCopy}>
            <Text style={styles.listCardTitle}>{app.appName}</Text>
            <Text style={styles.listCardMeta} numberOfLines={1}>
              {app.packageName}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.inlineActionButton, isBusy && styles.inlineActionButtonDisabled]}
          onPress={() => void saveSelectedApp(app, false)}
          disabled={isBusy}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={colors.text} />
          ) : (
            <Text style={styles.inlineActionButtonText}>Add privately</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const renderCatalogAppRow = (app: CatalogApp) => {
    const isBusy = adding.has(app.packageName);
    const alreadySelected = selectedPackageNames.has(app.packageName) || Boolean(app.isSelected);

    return (
      <View key={app.packageName} style={styles.catalogCard}>
        <View style={styles.catalogCardTop}>
          {renderAppAvatar(app.displayName, app.iconUrl ?? app.appIcon)}
          <View style={styles.catalogCopy}>
            <Text style={styles.listCardTitle}>{app.displayName}</Text>
            <Text style={styles.catalogMeta}>
              {[app.category, app.developer].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>

        {app.description ? (
          <Text style={styles.catalogDescription} numberOfLines={2}>
            {app.description}
          </Text>
        ) : null}

        <TouchableOpacity
          style={[
            styles.catalogActionButton,
            alreadySelected && styles.catalogActionButtonSelected,
            isBusy && styles.inlineActionButtonDisabled,
          ]}
          onPress={() => !alreadySelected && void saveSelectedApp(app, false)}
          disabled={alreadySelected || isBusy}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={alreadySelected ? colors.textMuted : colors.white} />
          ) : (
            <Text
              style={[
                styles.catalogActionButtonText,
                alreadySelected && styles.catalogActionButtonTextSelected,
              ]}
            >
              {alreadySelected ? (app.isVisible ? 'Visible on profile' : 'Added privately') : 'Add privately'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const renderCatalogSection = (group: CatalogGroup) => (
    <View key={group.key} style={styles.sectionBlock}>
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>{group.title}</Text>
          <Text style={styles.sectionHint}>{group.subtitle}</Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.catalogRow}
      >
        {group.apps.map((app) => renderCatalogAppRow(app))}
      </ScrollView>
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.navButton}>
          <AppIcon name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>Manage apps</Text>
        <View style={styles.navButtonPlaceholder} />
      </View>

      <View style={styles.heroCard}>
        <Text style={styles.heroKicker}>{canUseDeviceScan ? 'ANDROID SCAN FLOW' : 'CURATED APP PICKER'}</Text>
        <Text style={styles.heroTitle}>
          {canUseDeviceScan ? 'Choose what your phone reveals' : 'Choose what your profile stands for'}
        </Text>
        <Text style={styles.heroSubtitle}>
          {canUseDeviceScan
            ? 'Scanning happens on-device. Only the apps you select become part of your Appstalker list.'
            : 'Search by app name and pick from a curated catalog. No bundle names, no technical setup.'}
        </Text>

        <View style={styles.searchBox}>
          <AppIcon name="search-outline" size={18} color={colors.textSoft} />
          <TextInput
            style={styles.searchInput}
            placeholder={canUseDeviceScan ? 'Search selected or detected apps' : 'Search by app name'}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor={colors.textSoft}
          />
        </View>

        {canUseDeviceScan ? (
          <TouchableOpacity style={styles.primaryAction} onPress={confirmAndScan} disabled={syncing}>
            {syncing ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <AppIcon name="scan-outline" size={18} color={colors.white} />
                <Text style={styles.primaryActionText}>Scan Android apps</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.catalogLead}>
            <AppIcon name="apps" size={18} color={colors.primary} />
            <Text style={styles.catalogLeadText}>Your selected iPhone apps stay private until you make them visible.</Text>
          </View>
        )}

        {infoMessage ? (
          <View style={styles.infoBanner}>
            <Text style={styles.infoBannerText}>{infoMessage}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Selected apps</Text>
            <Text style={styles.sectionHint}>
              {activeTab === 'visible'
                ? 'These apps are visible on your profile.'
                : 'These apps stay private until you switch them on.'}
            </Text>
          </View>
          <View style={styles.bulkActions}>
            <TouchableOpacity style={styles.bulkButton} onPress={() => void updateAllVisibility(true)}>
              <Text style={styles.bulkButtonText}>Show all</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.bulkButton} onPress={() => void updateAllVisibility(false)}>
              <Text style={styles.bulkButtonText}>Hide all</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.segmentedControl}>
          <TouchableOpacity
            style={[styles.segmentButton, activeTab === 'visible' && styles.segmentButtonActive]}
            onPress={() => setActiveTab('visible')}
          >
            <Text style={[styles.segmentButtonText, activeTab === 'visible' && styles.segmentButtonTextActive]}>
              Visible
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentButton, activeTab === 'hidden' && styles.segmentButtonActive]}
            onPress={() => setActiveTab('hidden')}
          >
            <Text style={[styles.segmentButtonText, activeTab === 'hidden' && styles.segmentButtonTextActive]}>
              Hidden
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : filteredManagedApps.length > 0 ? (
          filteredManagedApps.map((app) => renderManagedAppRow(app))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateTitle}>
              {activeTab === 'visible' ? 'No visible apps yet' : 'No hidden apps yet'}
            </Text>
            <Text style={styles.emptyStateCopy}>
              {canUseDeviceScan
                ? 'Run a scan, then choose the apps that should live in your profile.'
                : 'Pick apps from the catalog and they will land here privately first.'}
            </Text>
          </View>
        )}
      </View>

      {canUseDeviceScan ? (
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Detected on this device</Text>
              <Text style={styles.sectionHint}>These apps were found locally but are not in Appstalker yet.</Text>
            </View>
          </View>

          {syncing ? (
            <View style={styles.loadingState}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : filteredDetectedApps.length > 0 ? (
            filteredDetectedApps.map((app) => renderDetectedAppRow(app))
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateTitle}>No pending Android apps</Text>
              <Text style={styles.emptyStateCopy}>
                Scan again whenever you install something new and want to review it.
              </Text>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>{showingCatalogSearch ? 'Search results' : 'Browse the catalog'}</Text>
              <Text style={styles.sectionHint}>
                {showingCatalogSearch
                  ? 'Tap any result to add it privately to your list.'
                  : 'Start with the most common app identities people choose.'}
              </Text>
            </View>
          </View>

          {catalogLoading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : showingCatalogSearch ? (
            catalogSearchResults.length > 0 ? (
              catalogSearchResults.map((app) => renderCatalogAppRow(app))
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateTitle}>No catalog matches</Text>
                <Text style={styles.emptyStateCopy}>Try a broader app name like Spotify, Uber or Notion.</Text>
              </View>
            )
          ) : (
            featuredGroups.map((group) => renderCatalogSection(group))
          )}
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
    paddingTop: spacing.xl,
    paddingBottom: 140,
    gap: spacing.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  navButtonPlaceholder: {
    width: 40,
    height: 40,
  },
  navTitle: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
    ...shadows.card,
  },
  heroKicker: {
    fontSize: typography.caption,
    color: colors.textSoft,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  heroTitle: {
    fontSize: typography.h2,
    fontWeight: '700',
    color: colors.text,
  },
  heroSubtitle: {
    fontSize: typography.bodySm,
    lineHeight: 20,
    color: colors.textMuted,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.backgroundElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.body,
    color: colors.text,
    paddingVertical: 0,
  },
  primaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.text,
  },
  primaryActionText: {
    color: colors.white,
    fontSize: typography.body,
    fontWeight: '700',
  },
  catalogLead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  catalogLeadText: {
    flex: 1,
    fontSize: typography.bodySm,
    color: colors.text,
    lineHeight: 18,
  },
  infoBanner: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  infoBannerText: {
    fontSize: typography.bodySm,
    color: colors.text,
    lineHeight: 18,
  },
  sectionBlock: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: typography.h3,
    fontWeight: '700',
    color: colors.text,
  },
  sectionHint: {
    marginTop: spacing.xxs,
    fontSize: typography.bodySm,
    color: colors.textSoft,
    lineHeight: 18,
  },
  bulkActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  bulkButton: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bulkButtonText: {
    fontSize: typography.caption,
    fontWeight: '700',
    color: colors.text,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
  },
  segmentButtonActive: {
    backgroundColor: colors.text,
  },
  segmentButtonText: {
    fontSize: typography.bodySm,
    fontWeight: '700',
    color: colors.textSoft,
  },
  segmentButtonTextActive: {
    color: colors.white,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadows.soft,
  },
  listCardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  listCardCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  listCardTitle: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  listCardMeta: {
    fontSize: typography.bodySm,
    color: colors.textSoft,
  },
  toggleWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  appIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
  },
  appIconFallback: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appIconInitial: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  inlineActionButton: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceStrong,
    minWidth: 108,
    alignItems: 'center',
  },
  inlineActionButtonDisabled: {
    opacity: 0.6,
  },
  inlineActionButtonText: {
    fontSize: typography.bodySm,
    fontWeight: '700',
    color: colors.text,
  },
  catalogRow: {
    gap: spacing.md,
    paddingRight: spacing.sm,
  },
  catalogCard: {
    width: 240,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadows.soft,
  },
  catalogCardTop: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  catalogCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  catalogMeta: {
    fontSize: typography.bodySm,
    color: colors.textSoft,
    lineHeight: 18,
  },
  catalogDescription: {
    fontSize: typography.bodySm,
    color: colors.textMuted,
    lineHeight: 18,
  },
  catalogActionButton: {
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.text,
  },
  catalogActionButtonSelected: {
    backgroundColor: colors.surfaceStrong,
  },
  catalogActionButtonText: {
    color: colors.white,
    fontSize: typography.bodySm,
    fontWeight: '700',
  },
  catalogActionButtonTextSelected: {
    color: colors.text,
  },
  loadingState: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.xs,
  },
  emptyStateTitle: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  emptyStateCopy: {
    fontSize: typography.bodySm,
    color: colors.textSoft,
    lineHeight: 18,
  },
});
