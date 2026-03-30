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
import { getImageSource } from '../../utils/iconHelpers';
import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

type ListType = 'followers' | 'following';

export default function FollowersListScreen({ route, navigation }: any) {
  const params = route?.params || {};
  const listType: ListType = params.type || 'followers';
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadList();
  }, [params.username, listType]);

  const loadList = async () => {
    try {
      setLoading(true);
      setError(null);
      const endpoint = listType === 'following' ? API_ENDPOINTS.SOCIAL.FOLLOWING : API_ENDPOINTS.SOCIAL.FOLLOWERS;
      const response = await api.get(endpoint, {
        params: params.username ? { username: params.username } : undefined,
      });
      const key = listType === 'following' ? 'following' : 'followers';
      setUsers(response.data[key] || []);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load list');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  const title = listType === 'followers' ? 'Followers' : 'Following';
  const subtitle =
    listType === 'followers'
      ? 'People who can see this profile and keep up with its public stack.'
      : 'Accounts this profile follows for app discovery.';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <AppIcon
            name={listType === 'followers' ? 'people-outline' : 'person-add-outline'}
            size={18}
            color={colors.white}
          />
        </View>
        <Text style={styles.heroKicker}>SOCIAL GRAPH</Text>
        <Text style={styles.heroTitle}>{title}</Text>
        <Text style={styles.heroSubtitle}>{subtitle}</Text>
      </View>

      {users.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconWrap}>
            <AppIcon name="people-outline" size={24} color={colors.text} />
          </View>
          <Text style={styles.emptyText}>Nothing to show yet</Text>
          <Text style={styles.emptySubtext}>
            This list will populate as people follow or get followed.
          </Text>
        </View>
      ) : (
        users.map((item) => {
          const avatarSource = getImageSource(item.avatarUrl);

          return (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() => navigation.navigate('UserProfile', { username: item.username })}
            >
              {avatarSource ? (
                <Image source={{ uri: avatarSource }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarText}>{item.displayName?.[0]?.toUpperCase()}</Text>
                </View>
              )}

              <View style={styles.copy}>
                <Text style={styles.displayName}>{item.displayName}</Text>
                <Text style={styles.username}>@{item.username}</Text>
                {item.bio ? (
                  <Text style={styles.bio} numberOfLines={1}>
                    {item.bio}
                  </Text>
                ) : null}
              </View>

              <AppIcon name="chevron-forward" size={18} color={colors.textSoft} />
            </TouchableOpacity>
          );
        })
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadows.soft,
  },
  avatarImage: {
    width: 58,
    height: 58,
    borderRadius: 20,
    marginRight: spacing.md,
  },
  avatarFallback: {
    width: 58,
    height: 58,
    borderRadius: 20,
    marginRight: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  avatarText: {
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  copy: {
    flex: 1,
  },
  displayName: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  username: {
    marginTop: 2,
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
  bio: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.bodySm,
  },
});
