import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

export default function LikedProfilesScreen({ navigation }: any) {
  const [profiles, setProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProfiles();
  }, []);

  const loadProfiles = async () => {
    try {
      const response = await api.get(API_ENDPOINTS.PROFILE.LIKED);
      setProfiles(response.data.profiles || []);
    } catch (error) {
      console.error('Load liked profiles error:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <AppIcon name="heart-outline" size={18} color={colors.white} />
        </View>
        <Text style={styles.heroKicker}>SAVED PEOPLE</Text>
        <Text style={styles.heroTitle}>Liked profiles</Text>
        <Text style={styles.heroSubtitle}>
          The people you bookmarked for inspiration, follow-up or discovery.
        </Text>
      </View>

      {profiles.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconWrap}>
            <AppIcon name="heart-outline" size={24} color={colors.text} />
          </View>
          <Text style={styles.emptyText}>No liked profiles yet</Text>
          <Text style={styles.emptySubtext}>Tap the heart on a profile to save it here.</Text>
        </View>
      ) : (
        profiles.map((profile) => (
          <TouchableOpacity
            key={profile.id}
            style={styles.card}
            onPress={() => navigation.navigate('UserProfile', { username: profile.username })}
          >
            {profile.avatarUrl ? (
              <Image source={{ uri: profile.avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>{profile.displayName?.[0]?.toUpperCase()}</Text>
              </View>
            )}

            <View style={styles.copy}>
              <Text style={styles.name}>{profile.displayName}</Text>
              <Text style={styles.handle}>@{profile.username}</Text>
              {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
            </View>

            <View style={styles.heartPill}>
              <AppIcon name="heart" size={16} color={colors.danger} />
            </View>
          </TouchableOpacity>
        ))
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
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
  heroSubtitle: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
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
  card: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    ...shadows.soft,
  },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 20,
    marginRight: spacing.md,
  },
  avatarFallback: {
    width: 62,
    height: 62,
    borderRadius: 20,
    marginRight: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  avatarInitial: {
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  copy: {
    flex: 1,
  },
  name: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  handle: {
    marginTop: 2,
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
  bio: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.bodySm,
    lineHeight: 20,
  },
  heartPill: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerSoft,
  },
});
