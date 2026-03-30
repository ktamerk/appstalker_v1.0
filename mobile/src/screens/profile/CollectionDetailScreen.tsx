import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AppIcon from '../../components/AppIcon';

import api from '../../services/api';
import { API_ENDPOINTS } from '../../config/api';
import { getImageSource } from '../../utils/iconHelpers';
import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

interface CollectionApp {
  id: string;
  packageName: string;
  appName: string;
  appIcon?: string | null;
  note?: string | null;
}

interface Collection {
  id: string;
  title: string;
  description?: string | null;
  isPublic: boolean;
  apps: CollectionApp[];
  appCount?: number;
}

export default function CollectionDetailScreen({ route, navigation }: any) {
  const { id, title: titleParam } = route.params || {};
  const [collection, setCollection] = useState<Collection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCollection = useCallback(async () => {
    if (!id) return;

    try {
      setLoading(true);
      setError(null);
      const response = await api.get(API_ENDPOINTS.COLLECTIONS.GET(id));
      setCollection(response.data.collection);
      navigation.setOptions({ title: response.data.collection?.title || 'Collection' });
    } catch (err: any) {
      const message = err.response?.data?.error || 'Failed to load collection';
      setError(message);
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  }, [id, navigation]);

  useEffect(() => {
    loadCollection();
  }, [loadCollection]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (error || !collection) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error || 'Collection not found'}</Text>
      </View>
    );
  }

  const appCount = collection.appCount ?? collection.apps?.length ?? 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <AppIcon name="albums-outline" size={18} color={colors.white} />
        </View>
        <Text style={styles.heroKicker}>CURATED STACK</Text>
        <Text style={styles.heroTitle}>{collection.title || titleParam}</Text>

        <View style={styles.metaRow}>
          <View
            style={[
              styles.statusPill,
              collection.isPublic ? styles.statusPillPublic : styles.statusPillPrivate,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                collection.isPublic ? styles.statusTextPublic : styles.statusTextPrivate,
              ]}
            >
              {collection.isPublic ? 'Public' : 'Private'}
            </Text>
          </View>
          <Text style={styles.metaText}>{appCount} apps</Text>
        </View>

        {collection.description ? (
          <Text style={styles.heroSubtitle}>{collection.description}</Text>
        ) : null}
      </View>

      {collection.apps?.length ? (
        collection.apps.map((app) => {
          const iconSrc = getImageSource(app.appIcon);

          return (
            <TouchableOpacity
              key={app.id}
              style={styles.appCard}
              onPress={() =>
                navigation.navigate('AppDetail', {
                  packageName: app.packageName,
                  appName: app.appName,
                })
              }
            >
              {iconSrc ? (
                <Image source={{ uri: iconSrc }} style={styles.appIcon} />
              ) : (
                <View style={styles.appIconFallback}>
                  <Text style={styles.appIconInitial}>{app.appName?.[0]?.toUpperCase()}</Text>
                </View>
              )}

              <View style={styles.appCopy}>
                <Text style={styles.appName}>{app.appName}</Text>
                <Text style={styles.packageName}>{app.packageName}</Text>
                {app.note ? (
                  <Text style={styles.note} numberOfLines={2}>
                    {app.note}
                  </Text>
                ) : null}
              </View>

              <AppIcon name="chevron-forward" size={18} color={colors.textSoft} />
            </TouchableOpacity>
          );
        })
      ) : (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconWrap}>
            <AppIcon name="albums-outline" size={24} color={colors.text} />
          </View>
          <Text style={styles.emptyText}>No apps in this collection yet</Text>
          <Text style={styles.emptySubtext}>Add a few apps to turn this into a shareable stack.</Text>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  errorText: {
    color: colors.danger,
    fontSize: typography.body,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.card,
  },
  heroBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
  },
  heroKicker: {
    marginTop: spacing.md,
    color: colors.textSoft,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  heroTitle: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.h1,
    fontWeight: '700',
  },
  metaRow: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  statusPillPublic: {
    backgroundColor: colors.successSoft,
  },
  statusPillPrivate: {
    backgroundColor: colors.surfaceMuted,
  },
  statusText: {
    fontSize: typography.bodySm,
    fontWeight: '700',
  },
  statusTextPublic: {
    color: colors.success,
  },
  statusTextPrivate: {
    color: colors.text,
  },
  metaText: {
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
  heroSubtitle: {
    marginTop: spacing.md,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  appCard: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadows.soft,
  },
  appIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    marginRight: spacing.md,
  },
  appIconFallback: {
    width: 52,
    height: 52,
    borderRadius: 16,
    marginRight: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  appIconInitial: {
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  appCopy: {
    flex: 1,
  },
  appName: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  packageName: {
    marginTop: 2,
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
  note: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.bodySm,
    lineHeight: 20,
  },
  emptyState: {
    marginTop: spacing.xl,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xxl,
    ...shadows.soft,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  emptyText: {
    marginTop: spacing.md,
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  emptySubtext: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.body,
    textAlign: 'center',
    lineHeight: 22,
  },
});
