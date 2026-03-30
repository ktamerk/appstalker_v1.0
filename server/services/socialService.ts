import { and, desc, eq, inArray, ne, notInArray, or, sql } from 'drizzle-orm';
import { follows, friendRequests, installedApps, likes, notifications, profiles, users } from '../../shared/schema';
import { db } from '../db';
import { ServiceError } from '../lib/serviceError';
import { createNotification } from './notificationService';

const REQUEST_TYPES = {
  FRIEND: 'friend',
  FOLLOW: 'follow',
} as const;

const REQUEST_STATUSES = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
} as const;

const buildRequestMetadata = (requestId: string, requestType: string) =>
  JSON.stringify({ requestId, requestType });

const ensureFollowRelationship = async (followerId: string, followingId: string) => {
  const [existing] = await db
    .select()
    .from(follows)
    .where(and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)))
    .limit(1);

  if (!existing) {
    await db.insert(follows).values({
      followerId,
      followingId,
    });
  }
};

const getPendingFollowRequestIds = async (senderId: string, receiverIds: string[]) => {
  if (receiverIds.length === 0) {
    return new Set<string>();
  }

  const rows = await db
    .select({ receiverId: friendRequests.receiverId })
    .from(friendRequests)
    .where(
      and(
        eq(friendRequests.senderId, senderId),
        eq(friendRequests.requestType, REQUEST_TYPES.FOLLOW),
        eq(friendRequests.status, REQUEST_STATUSES.PENDING),
        inArray(friendRequests.receiverId, receiverIds)
      )
    );

  return new Set(rows.map((row) => row.receiverId));
};

const getFollowingIds = async (viewerId: string) => {
  const rows = await db
    .select({ followingId: follows.followingId })
    .from(follows)
    .where(eq(follows.followerId, viewerId));

  return rows.map((row) => row.followingId);
};

const getLegacyDiscoverUsers = async (viewerId: string, limit: number, excludedUserIds: string[] = []) => {
  const whereClauses = [ne(users.id, viewerId), eq(profiles.isPrivate, false)];

  if (excludedUserIds.length > 0) {
    whereClauses.push(notInArray(users.id, excludedUserIds));
  }

  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      bio: profiles.bio,
      isPrivate: profiles.isPrivate,
      appsCount: sql<number>`count(${installedApps.id})::int`,
      overlapCount: sql<number>`0`,
      mutualFollowers: sql<number>`0`,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .leftJoin(installedApps, and(eq(installedApps.userId, users.id), eq(installedApps.isVisible, true)))
    .where(and(...whereClauses))
    .groupBy(users.id, profiles.displayName, profiles.avatarUrl, profiles.bio, profiles.isPrivate)
    .orderBy(desc(sql`count(${installedApps.id})`))
    .limit(limit);
};

export const getPersonalizedDiscoverUsers = async (viewerId: string, limit: number) => {
  const viewerApps = await db
    .select({ packageName: installedApps.packageName })
    .from(installedApps)
    .where(and(eq(installedApps.userId, viewerId), eq(installedApps.isVisible, true)));

  const followingIds = await getFollowingIds(viewerId);

  if (viewerApps.length === 0) {
    return {
      users: await getLegacyDiscoverUsers(viewerId, limit, followingIds),
      fallback: true,
    };
  }

  const viewerPackages = viewerApps.map((row) => row.packageName);

  const overlapRows = await db
    .select({
      userId: installedApps.userId,
      overlapCount: sql<number>`count(*)::int`,
    })
    .from(installedApps)
    .innerJoin(profiles, eq(installedApps.userId, profiles.userId))
    .where(
      and(
        eq(installedApps.isVisible, true),
        eq(profiles.isPrivate, false),
        inArray(installedApps.packageName, viewerPackages),
        ne(installedApps.userId, viewerId),
        followingIds.length > 0 ? notInArray(installedApps.userId, followingIds) : undefined
      )
    )
    .groupBy(installedApps.userId)
    .orderBy(desc(sql`count(*)`))
    .limit(200);

  const candidateIds = overlapRows.map((row) => row.userId);

  if (candidateIds.length === 0) {
    return {
      users: await getLegacyDiscoverUsers(viewerId, limit, followingIds),
      fallback: true,
    };
  }

  let mutualMap = new Map<string, number>();
  if (followingIds.length > 0) {
    const mutualRows = await db
      .select({
        targetId: follows.followingId,
        count: sql<number>`count(*)::int`,
      })
      .from(follows)
      .where(and(inArray(follows.followerId, followingIds), inArray(follows.followingId, candidateIds)))
      .groupBy(follows.followingId);

    mutualMap = new Map(mutualRows.map((row) => [row.targetId, row.count]));
  }

  const baseScores = new Map<string, number>();
  overlapRows.forEach((row) => {
    const mutualFactor = (mutualMap.get(row.userId) ?? 0) * 2;
    baseScores.set(row.userId, row.overlapCount * 3 + mutualFactor);
  });

  const userRecords = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      bio: profiles.bio,
      isPrivate: profiles.isPrivate,
      appsCount: sql<number>`count(${installedApps.id})::int`,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .leftJoin(installedApps, and(eq(installedApps.userId, users.id), eq(installedApps.isVisible, true)))
    .where(inArray(users.id, candidateIds))
    .groupBy(users.id, profiles.displayName, profiles.avatarUrl, profiles.bio, profiles.isPrivate);

  const usersWithScores = userRecords
    .map((user) => ({
      ...user,
      overlapCount: overlapRows.find((row) => row.userId === user.id)?.overlapCount ?? 0,
      mutualFollowers: mutualMap.get(user.id) ?? 0,
      score: baseScores.get(user.id) ?? 0,
    }))
    .sort((a, b) => b.score - a.score || b.appsCount - a.appsCount)
    .slice(0, limit);

  return {
    users: usersWithScores,
    fallback: false,
  };
};

const getVisibleAppsByUserId = async (userIds: string[], previewLimit = 4) => {
  if (userIds.length === 0) {
    return new Map<
      string,
      Array<{
        id: string;
        packageName: string;
        appName: string;
        appIcon: string | null;
        platform: string;
      }>
    >();
  }

  const rows = await db
    .select({
      id: installedApps.id,
      userId: installedApps.userId,
      packageName: installedApps.packageName,
      appName: installedApps.appName,
      appIcon: installedApps.appIcon,
      platform: installedApps.platform,
    })
    .from(installedApps)
    .where(and(eq(installedApps.isVisible, true), inArray(installedApps.userId, userIds)))
    .orderBy(installedApps.userId, desc(installedApps.installedAt));

  const previews = new Map<
    string,
    Array<{
      id: string;
      packageName: string;
      appName: string;
      appIcon: string | null;
      platform: string;
    }>
  >();

  rows.forEach((row) => {
    const existing = previews.get(row.userId) ?? [];
    if (existing.length < previewLimit) {
      existing.push({
        id: row.id,
        packageName: row.packageName,
        appName: row.appName,
        appIcon: row.appIcon,
        platform: row.platform,
      });
      previews.set(row.userId, existing);
    }
  });

  return previews;
};

const resolveTargetUser = async (viewerId: string, username?: string) => {
  if (!username) {
    const [viewerProfile] = await db.select().from(profiles).where(eq(profiles.userId, viewerId)).limit(1);
    return { userId: viewerId, profile: viewerProfile };
  }

  const [targetUser] = await db.select().from(users).where(eq(users.username, username)).limit(1);
  if (!targetUser) {
    throw new ServiceError(404, 'User not found');
  }

  const [targetProfile] = await db.select().from(profiles).where(eq(profiles.userId, targetUser.id)).limit(1);
  if (!targetProfile) {
    throw new ServiceError(404, 'User not found');
  }

  if (targetProfile.isPrivate && targetUser.id !== viewerId) {
    const [relation] = await db
      .select()
      .from(follows)
      .where(and(eq(follows.followerId, viewerId), eq(follows.followingId, targetUser.id)))
      .limit(1);

    if (!relation) {
      throw new ServiceError(403, 'This profile is private');
    }
  }

  return { userId: targetUser.id, profile: targetProfile };
};

export const followUser = async (followerId: string, followingId: string) => {
  if (followerId === followingId) {
    throw new ServiceError(400, 'Cannot follow yourself');
  }

  const [existing] = await db
    .select()
    .from(follows)
    .where(and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)))
    .limit(1);

  if (existing) {
    throw new ServiceError(400, 'Already following this user');
  }

  const [targetUser] = await db.select().from(users).where(eq(users.id, followingId)).limit(1);
  if (!targetUser) {
    throw new ServiceError(404, 'User not found');
  }

  const [targetProfile] = await db.select().from(profiles).where(eq(profiles.userId, followingId)).limit(1);
  if (!targetProfile) {
    throw new ServiceError(404, 'Profile not found');
  }

  const [existingFollowRequest] = await db
    .select()
    .from(friendRequests)
    .where(
      and(
        eq(friendRequests.senderId, followerId),
        eq(friendRequests.receiverId, followingId),
        eq(friendRequests.requestType, REQUEST_TYPES.FOLLOW)
      )
    )
    .limit(1);

  if (targetProfile.isPrivate) {
    if (existingFollowRequest?.status === REQUEST_STATUSES.PENDING) {
      return {
        statusCode: 200,
        payload: {
          message: 'Follow request already pending',
          request: existingFollowRequest,
          requestPending: true,
        },
      };
    }

    const [request] = existingFollowRequest
      ? await db
          .update(friendRequests)
          .set({
            status: REQUEST_STATUSES.PENDING,
            updatedAt: new Date(),
          })
          .where(eq(friendRequests.id, existingFollowRequest.id))
          .returning()
      : await db
          .insert(friendRequests)
          .values({
            senderId: followerId,
            receiverId: followingId,
            requestType: REQUEST_TYPES.FOLLOW,
            status: REQUEST_STATUSES.PENDING,
          })
          .returning();

    await createNotification({
      userId: followingId,
      type: 'follow_request',
      content: 'requested to follow you',
      relatedUserId: followerId,
      metadata: buildRequestMetadata(request.id, REQUEST_TYPES.FOLLOW),
    });

    return {
      statusCode: 202,
      payload: {
        message: 'Follow request sent',
        request,
        requestPending: true,
      },
    };
  }

  const [follow] = await db
    .insert(follows)
    .values({
      followerId,
      followingId,
    })
    .returning();

  await createNotification({
    userId: followingId,
    type: 'new_follower',
    content: 'started following you',
    relatedUserId: followerId,
  });

  return {
    statusCode: 200,
    payload: {
      message: 'Followed successfully',
      follow,
    },
  };
};

export const unfollowUser = async (followerId: string, followingId: string) => {
  const [follow] = await db
    .select()
    .from(follows)
    .where(and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)))
    .limit(1);

  if (follow) {
    await db
      .delete(follows)
      .where(and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)));

    return { message: 'Unfollowed successfully' };
  }

  const [pendingRequest] = await db
    .select()
    .from(friendRequests)
    .where(
      and(
        eq(friendRequests.senderId, followerId),
        eq(friendRequests.receiverId, followingId),
        eq(friendRequests.requestType, REQUEST_TYPES.FOLLOW),
        eq(friendRequests.status, REQUEST_STATUSES.PENDING)
      )
    )
    .limit(1);

  if (pendingRequest) {
    await db.delete(friendRequests).where(eq(friendRequests.id, pendingRequest.id));
    return { message: 'Follow request cancelled' };
  }

  return { message: 'Nothing to cancel' };
};

export const getFollowers = async (viewerId: string, username?: string) => {
  const { userId } = await resolveTargetUser(viewerId, username);

  const followers = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      followedAt: follows.createdAt,
    })
    .from(follows)
    .innerJoin(users, eq(follows.followerId, users.id))
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(follows.followingId, userId));

  return { followers };
};

export const getFollowing = async (viewerId: string, username?: string) => {
  const { userId } = await resolveTargetUser(viewerId, username);

  const following = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      followedAt: follows.createdAt,
    })
    .from(follows)
    .innerJoin(users, eq(follows.followingId, users.id))
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(follows.followerId, userId));

  return { following };
};

export const getFollowingFeed = async (viewerId: string, suggestionLimit: number) => {
  const followingRows = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      bio: profiles.bio,
      isPrivate: profiles.isPrivate,
      followedAt: follows.createdAt,
    })
    .from(follows)
    .innerJoin(users, eq(follows.followingId, users.id))
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(follows.followerId, viewerId))
    .orderBy(desc(follows.createdAt));

  const discoverResult = await getPersonalizedDiscoverUsers(viewerId, suggestionLimit);
  const suggestionRows = discoverResult.users.slice(0, suggestionLimit);

  const followingIds = followingRows.map((row) => row.id);
  const suggestionIds = suggestionRows.map((row) => row.id);
  const appPreviewMap = await getVisibleAppsByUserId([...followingIds, ...suggestionIds]);
  const pendingFollowRequestIds = await getPendingFollowRequestIds(viewerId, suggestionIds);

  return {
    following: followingRows.map((row) => ({
      ...row,
      apps: appPreviewMap.get(row.id) ?? [],
      isFollowing: true,
      isFollowRequested: false,
    })),
    suggestions: suggestionRows.map((row) => ({
      ...row,
      apps: appPreviewMap.get(row.id) ?? [],
      isFollowing: false,
      isFollowRequested: pendingFollowRequestIds.has(row.id),
    })),
    fallback: discoverResult.fallback,
  };
};

export const sendFriendRequest = async (senderId: string, receiverId: string) => {
  if (senderId === receiverId) {
    throw new ServiceError(400, 'Cannot send friend request to yourself');
  }

  const [existing] = await db
    .select()
    .from(friendRequests)
    .where(
      and(
        eq(friendRequests.requestType, REQUEST_TYPES.FRIEND),
        or(
          and(eq(friendRequests.senderId, senderId), eq(friendRequests.receiverId, receiverId)),
          and(eq(friendRequests.senderId, receiverId), eq(friendRequests.receiverId, senderId))
        )
      )
    )
    .limit(1);

  if (existing) {
    throw new ServiceError(400, 'Friend request already exists');
  }

  const [request] = await db
    .insert(friendRequests)
    .values({
      senderId,
      receiverId,
      requestType: REQUEST_TYPES.FRIEND,
      status: REQUEST_STATUSES.PENDING,
    })
    .returning();

  await createNotification({
    userId: receiverId,
    type: 'friend_request',
    content: 'sent you a friend request',
    relatedUserId: senderId,
    metadata: buildRequestMetadata(request.id, REQUEST_TYPES.FRIEND),
  });

  return {
    message: 'Friend request sent',
    request,
  };
};

export const updateFriendRequest = async (
  userId: string,
  requestId: string,
  status: typeof REQUEST_STATUSES.ACCEPTED | typeof REQUEST_STATUSES.REJECTED
) => {
  const [request] = await db.select().from(friendRequests).where(eq(friendRequests.id, requestId)).limit(1);

  if (!request) {
    throw new ServiceError(404, 'Friend request not found');
  }

  if (request.receiverId !== userId) {
    throw new ServiceError(403, 'Not authorized');
  }

  if (request.status !== REQUEST_STATUSES.PENDING) {
    throw new ServiceError(400, 'Request has already been processed');
  }

  const [updatedRequest] = await db
    .update(friendRequests)
    .set({ status, updatedAt: new Date() })
    .where(eq(friendRequests.id, requestId))
    .returning();

  if (status === REQUEST_STATUSES.ACCEPTED) {
    if (request.requestType === REQUEST_TYPES.FRIEND) {
      await ensureFollowRelationship(request.senderId, request.receiverId);
      await ensureFollowRelationship(request.receiverId, request.senderId);
    } else {
      await ensureFollowRelationship(request.senderId, request.receiverId);
    }

    const acceptedType =
      request.requestType === REQUEST_TYPES.FRIEND ? 'friend_request_accepted' : 'follow_request_accepted';
    const acceptedContent =
      request.requestType === REQUEST_TYPES.FRIEND ? 'accepted your friend request' : 'approved your follow request';

    await createNotification({
      userId: request.senderId,
      type: acceptedType,
      content: acceptedContent,
      relatedUserId: userId,
      metadata: buildRequestMetadata(request.id, request.requestType),
    });
  }

  return {
    message: request.requestType === REQUEST_TYPES.FRIEND ? `Friend request ${status}` : `Follow request ${status}`,
    request: updatedRequest,
  };
};

export const getFriendRequests = async (userId: string) => {
  const requests = await db
    .select({
      id: friendRequests.id,
      requestType: friendRequests.requestType,
      status: friendRequests.status,
      createdAt: friendRequests.createdAt,
      sender: {
        id: users.id,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      },
    })
    .from(friendRequests)
    .innerJoin(users, eq(friendRequests.senderId, users.id))
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(and(eq(friendRequests.receiverId, userId), eq(friendRequests.status, REQUEST_STATUSES.PENDING)));

  return { requests };
};

export const likeProfile = async (userId: string, profileId: string) => {
  const [existing] = await db
    .select()
    .from(likes)
    .where(and(eq(likes.userId, userId), eq(likes.profileId, profileId)))
    .limit(1);

  if (existing) {
    throw new ServiceError(400, 'Already liked this profile');
  }

  const [like] = await db
    .insert(likes)
    .values({
      userId,
      profileId,
    })
    .returning();

  const [profile] = await db.select().from(profiles).where(eq(profiles.id, profileId)).limit(1);

  if (profile) {
    await createNotification({
      userId: profile.userId,
      type: 'profile_like',
      content: 'liked your profile',
      relatedUserId: userId,
    });
  }

  return {
    message: 'Profile liked',
    like,
  };
};

export const unlikeProfile = async (userId: string, profileId: string) => {
  await db.delete(likes).where(and(eq(likes.userId, userId), eq(likes.profileId, profileId)));
  return { message: 'Like removed' };
};

export const getDiscoverUsers = async (viewerId: string, limit: number) => {
  const followingIds = await getFollowingIds(viewerId);
  const discover = await getLegacyDiscoverUsers(viewerId, limit, followingIds);
  return { users: discover };
};

export const getSimilarUsers = async (viewerId: string) => {
  const viewerApps = await db
    .select({ packageName: installedApps.packageName })
    .from(installedApps)
    .where(and(eq(installedApps.userId, viewerId), eq(installedApps.isVisible, true)));

  if (viewerApps.length === 0) {
    return { users: [] };
  }

  const viewerPackageNames = viewerApps.map((row) => row.packageName);
  const followingIds = await getFollowingIds(viewerId);
  const visibilityCondition =
    followingIds.length > 0
      ? or(eq(profiles.isPrivate, false), inArray(installedApps.userId, followingIds))
      : eq(profiles.isPrivate, false);

  const overlapRows = await db
    .select({
      userId: installedApps.userId,
      overlapCount: sql<number>`count(*)::int`,
    })
    .from(installedApps)
    .innerJoin(profiles, eq(installedApps.userId, profiles.userId))
    .where(
      and(
        eq(installedApps.isVisible, true),
        inArray(installedApps.packageName, viewerPackageNames),
        ne(installedApps.userId, viewerId),
        visibilityCondition
      )
    )
    .groupBy(installedApps.userId)
    .orderBy(desc(sql`count(*)`))
    .limit(20);

  if (overlapRows.length === 0) {
    return { users: [] };
  }

  const userIds = overlapRows.map((row) => row.userId);
  const followingIdSet = new Set(followingIds);
  const pendingFollowRequestIds = await getPendingFollowRequestIds(viewerId, userIds);

  const userRecords = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(inArray(users.id, userIds));

  const userMap = new Map(userRecords.map((user) => [user.id, user]));

  const sharedAppRows = await db
    .select({
      userId: installedApps.userId,
      appName: installedApps.appName,
    })
    .from(installedApps)
    .where(
      and(
        eq(installedApps.isVisible, true),
        inArray(installedApps.userId, userIds),
        inArray(installedApps.packageName, viewerPackageNames)
      )
    );

  const sharedMap = new Map<string, string[]>();
  sharedAppRows.forEach((row) => {
    const list = sharedMap.get(row.userId) ?? [];
    if (list.length < 3) {
      list.push(row.appName);
    }
    sharedMap.set(row.userId, list);
  });

  const payload = overlapRows
    .map((row) => {
      const info = userMap.get(row.userId);
      if (!info) {
        return null;
      }

      const matchScore = Math.min(100, Math.round((row.overlapCount / viewerPackageNames.length) * 100));
      return {
        user: info,
        overlapCount: row.overlapCount,
        matchScore,
        sharedApps: sharedMap.get(row.userId) ?? [],
        isFollowing: followingIdSet.has(row.userId),
        isFollowRequested: pendingFollowRequestIds.has(row.userId),
      };
    })
    .filter(Boolean);

  return { users: payload };
};
