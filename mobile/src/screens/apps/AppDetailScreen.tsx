import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AppIcon from '../../components/AppIcon';

import api from '../../services/api';
import { API_ENDPOINTS } from '../../config/api';
import { getImageSource } from '../../utils/iconHelpers';
import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

interface Comment {
  id: string;
  body: string;
  createdAt: string;
  parentId?: string | null;
  likesCount?: number;
  likedByViewer?: boolean;
  user: {
    id: string;
    username: string;
    displayName?: string;
    avatarUrl?: string | null;
  };
}

interface UserSnippet {
  userId: string;
  username: string;
  displayName?: string;
  avatarUrl?: string | null;
}

export default function AppDetailScreen({ route }: any) {
  const { packageName, appName } = route.params;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [appData, setAppData] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<UserSnippet[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [likeBusy, setLikeBusy] = useState<Record<string, boolean>>({});
  const friendsCount = stats?.friendsCount ?? users.length;

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get(API_ENDPOINTS.APPS.DETAIL(packageName));
      setAppData(response.data.app);
      setStats(response.data.stats || null);
      setUsers(response.data.users || []);
      setComments(response.data.comments || []);
    } catch (error) {
      console.error('Load app detail error:', error);
      Alert.alert('Error', 'Failed to load app details');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [packageName]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleInstallPress = () => {
    if (appData?.storeUrl) {
      Linking.openURL(appData.storeUrl);
    } else {
      Alert.alert('Store link not available');
    }
  };

  const handlePostComment = async () => {
    if (!newComment.trim()) return;
    try {
      const response = await api.post(API_ENDPOINTS.APPS.COMMENTS(packageName), {
        message: newComment.trim(),
      });
      setComments((prev) => [response.data.comment, ...prev]);
      setNewComment('');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to add comment');
    }
  };

  const handleToggleLike = async (comment: Comment) => {
    if (likeBusy[comment.id]) return;
    const currentlyLiked = Boolean(comment.likedByViewer);
    setLikeBusy((prev) => ({ ...prev, [comment.id]: true }));
    try {
      if (currentlyLiked) {
        await api.delete(API_ENDPOINTS.APPS.COMMENT_LIKE(packageName, comment.id));
      } else {
        await api.post(API_ENDPOINTS.APPS.COMMENT_LIKE(packageName, comment.id), {});
      }
      setComments((prev) =>
        prev.map((current) =>
          current.id === comment.id
            ? {
                ...current,
                likedByViewer: !currentlyLiked,
                likesCount: Math.max(0, (current.likesCount || 0) + (currentlyLiked ? -1 : 1)),
              }
            : current
        )
      );
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to update like');
    } finally {
      setLikeBusy((prev) => {
        const next = { ...prev };
        delete next[comment.id];
        return next;
      });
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
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} />}
    >
      <View style={styles.heroCard}>
        <Text style={styles.kicker}>APP PROFILE</Text>
        <View style={styles.heroRow}>
          {getImageSource(appData?.iconUrl) ? (
            <Image source={{ uri: getImageSource(appData?.iconUrl)! }} style={styles.appIcon} />
          ) : (
            <View style={styles.appIconFallback}>
              <Text style={styles.appIconInitial}>{(appData?.displayName || appName)?.[0] || 'A'}</Text>
            </View>
          )}
          <View style={styles.heroCopy}>
            <Text style={styles.appName}>{appData?.displayName || appName}</Text>
            {appData?.category ? <Text style={styles.appCategory}>{appData.category}</Text> : null}
          </View>
          <TouchableOpacity style={styles.installButton} onPress={handleInstallPress}>
            <AppIcon name="cloud-download-outline" size={18} color={colors.white} />
          </TouchableOpacity>
        </View>

        <View style={styles.badgeRow}>
          {stats?.isTrending ? <Text style={[styles.badge, styles.badgeAccent]}>Trending</Text> : null}
          {appData?.category ? <Text style={styles.badge}>{appData.category}</Text> : null}
          <Text style={styles.badge}>{stats?.totalInstallCount ?? 0} total</Text>
          <Text style={styles.badge}>{stats?.visibleInstallCount ?? 0} visible</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Visible installs</Text>
            <Text style={styles.statValue}>{stats?.visibleInstallCount ?? 0}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total installs</Text>
            <Text style={styles.statValue}>{stats?.totalInstallCount ?? 0}</Text>
          </View>
        </View>

        {appData?.description ? <Text style={styles.description}>{appData.description}</Text> : null}
      </View>

      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Who uses it</Text>
          <Text style={styles.sectionHint}>{friendsCount} profiles</Text>
        </View>
        {users.length ? (
          users.map((user) => {
            const avatarSource = getImageSource(user.avatarUrl);
            return (
              <View style={styles.userRow} key={user.userId}>
                {avatarSource ? (
                  <Image source={{ uri: avatarSource }} style={styles.userAvatar} />
                ) : (
                  <View style={styles.userAvatarFallback}>
                    <Text style={styles.userAvatarInitial}>{user.displayName?.[0]?.toUpperCase() || '?'}</Text>
                  </View>
                )}
                <View>
                  <Text style={styles.userName}>{user.displayName}</Text>
                  <Text style={styles.userHandle}>@{user.username}</Text>
                </View>
              </View>
            );
          })
        ) : (
          <Text style={styles.emptyText}>No visible profiles found.</Text>
        )}
      </View>

      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Comments</Text>
          <Text style={styles.sectionHint}>{comments.length}</Text>
        </View>

        <View style={styles.commentComposer}>
          <TextInput
            value={newComment}
            onChangeText={setNewComment}
            placeholder="Share how you use this app"
            placeholderTextColor={colors.textSoft}
            style={styles.commentInput}
            multiline
          />
          <TouchableOpacity style={styles.sendButton} onPress={handlePostComment}>
            <AppIcon name="send" size={16} color={colors.white} />
          </TouchableOpacity>
        </View>

        {comments.length === 0 ? <Text style={styles.emptyText}>No comments yet.</Text> : null}

        {comments.map((comment) => {
          const avatarSource = getImageSource(comment.user.avatarUrl);
          return (
            <View key={comment.id} style={styles.commentCard}>
              {avatarSource ? (
                <Image source={{ uri: avatarSource }} style={styles.commentAvatar} />
              ) : (
                <View style={styles.commentAvatarFallback}>
                  <Text style={styles.commentAvatarInitial}>
                    {comment.user.displayName?.[0]?.toUpperCase() || '?'}
                  </Text>
                </View>
              )}
              <View style={styles.commentBody}>
                <View style={styles.commentTop}>
                  <Text style={styles.commentAuthor}>
                    {comment.user.displayName || comment.user.username}
                  </Text>
                  <Text style={styles.commentTime}>{new Date(comment.createdAt).toLocaleDateString()}</Text>
                </View>
                <Text style={styles.commentText}>{comment.body}</Text>
                <TouchableOpacity
                  style={styles.likeButton}
                  onPress={() => handleToggleLike(comment)}
                  disabled={likeBusy[comment.id]}
                >
                  <AppIcon
                    name={comment.likedByViewer ? 'heart' : 'heart-outline'}
                    size={15}
                    color={comment.likedByViewer ? colors.danger : colors.textSoft}
                  />
                  <Text style={styles.likeCount}>{comment.likesCount || 0}</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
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
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.card,
  },
  kicker: {
    color: colors.textSoft,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  appIcon: {
    width: 72,
    height: 72,
    borderRadius: 22,
  },
  appIconFallback: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  appIconInitial: {
    color: colors.text,
    fontWeight: '700',
    fontSize: typography.display,
  },
  heroCopy: {
    flex: 1,
  },
  appName: {
    color: colors.text,
    fontSize: typography.h2,
    fontWeight: '700',
  },
  appCategory: {
    marginTop: 4,
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
  installButton: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  badge: {
    backgroundColor: colors.surfaceMuted,
    color: colors.text,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
    overflow: 'hidden',
    fontSize: typography.caption,
    fontWeight: '700',
  },
  badgeAccent: {
    backgroundColor: colors.accentSoft,
    color: colors.accent,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.backgroundElevated,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  statLabel: {
    color: colors.textSoft,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  statValue: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  description: {
    marginTop: spacing.lg,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  sectionCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.soft,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  sectionHint: {
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  userAvatar: {
    width: 46,
    height: 46,
    borderRadius: 16,
  },
  userAvatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  userAvatarInitial: {
    color: colors.text,
    fontWeight: '700',
  },
  userName: {
    color: colors.text,
    fontWeight: '700',
    fontSize: typography.body,
  },
  userHandle: {
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
  commentComposer: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.backgroundElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  commentInput: {
    flex: 1,
    minHeight: 40,
    color: colors.text,
    fontSize: typography.body,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
  },
  commentCard: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  commentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
  },
  commentAvatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  commentAvatarInitial: {
    color: colors.text,
    fontWeight: '700',
  },
  commentBody: {
    flex: 1,
  },
  commentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  commentAuthor: {
    color: colors.text,
    fontWeight: '700',
    fontSize: typography.bodySm,
  },
  commentTime: {
    color: colors.textSoft,
    fontSize: typography.caption,
  },
  commentText: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.bodySm,
    lineHeight: 20,
  },
  likeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  likeCount: {
    color: colors.textSoft,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textSoft,
  },
});
