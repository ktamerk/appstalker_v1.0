import { and, eq, sql } from 'drizzle-orm';
import { follows, friendRequests, installedApps, likes, profileLinks, profiles, users } from '../../shared/schema';
import { db } from '../db';
import { ServiceError } from '../lib/serviceError';

const ensureProfileForUser = async (userId: string) => {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) {
    throw new ServiceError(404, 'Profile not found');
  }

  let [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);

  if (!profile) {
    await db.insert(profiles).values({
      userId: user.id,
      displayName: user.username ?? user.email ?? 'New user',
    });

    [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  }

  if (!profile) {
    throw new ServiceError(404, 'Profile not found');
  }

  return { user, profile };
};

export const getMyProfile = async (userId: string) => {
  const { user, profile } = await ensureProfileForUser(userId);

  const followersCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(follows)
    .where(eq(follows.followingId, userId));

  const followingCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(follows)
    .where(eq(follows.followerId, userId));

  const apps = profile.showApps
    ? await db
        .select()
        .from(installedApps)
        .where(and(eq(installedApps.userId, userId), eq(installedApps.isVisible, true)))
        .orderBy(installedApps.installedAt)
    : [];

  const links = await db
    .select()
    .from(profileLinks)
    .where(eq(profileLinks.userId, userId))
    .orderBy(profileLinks.sortOrder, profileLinks.createdAt);

  return {
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
    },
    profile: {
      ...profile,
      followersCount: Number(followersCount[0].count),
      followingCount: Number(followingCount[0].count),
      links,
    },
    apps,
  };
};

export const getProfileByUsername = async (currentUserId: string, username: string) => {
  const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);

  if (!user) {
    throw new ServiceError(404, 'User not found');
  }

  const { profile } = await ensureProfileForUser(user.id);

  const [isFollowing] = await db
    .select()
    .from(follows)
    .where(and(eq(follows.followerId, currentUserId), eq(follows.followingId, user.id)))
    .limit(1);

  const [pendingFollowRequest] = await db
    .select()
    .from(friendRequests)
    .where(
      and(
        eq(friendRequests.senderId, currentUserId),
        eq(friendRequests.receiverId, user.id),
        eq(friendRequests.requestType, 'follow'),
        eq(friendRequests.status, 'pending')
      )
    )
    .limit(1);

  const canViewPrivateData = !profile.isPrivate || currentUserId === user.id || Boolean(isFollowing);

  const followersCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(follows)
    .where(eq(follows.followingId, user.id));

  const followingCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(follows)
    .where(eq(follows.followerId, user.id));

  const apps =
    profile.showApps && canViewPrivateData
      ? await db
          .select()
          .from(installedApps)
          .where(and(eq(installedApps.userId, user.id), eq(installedApps.isVisible, true)))
          .orderBy(installedApps.installedAt)
      : [];

  const links = canViewPrivateData
    ? await db
        .select()
        .from(profileLinks)
        .where(eq(profileLinks.userId, user.id))
        .orderBy(profileLinks.sortOrder, profileLinks.createdAt)
    : [];

  return {
    user: {
      id: user.id,
      username: user.username,
    },
    profile: {
      ...profile,
      followersCount: Number(followersCount[0].count),
      followingCount: Number(followingCount[0].count),
      isFollowing: Boolean(isFollowing),
      isFollowRequested: Boolean(pendingFollowRequest),
      links,
    },
    apps,
  };
};

type UpdateProfileInput = {
  displayName?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  showApps?: boolean;
  isPrivate?: boolean;
};

export const updateMyProfile = async (userId: string, input: UpdateProfileInput) => {
  const updateData: {
    updatedAt: Date;
    displayName?: string;
    bio?: string | null;
    avatarUrl?: string | null;
    showApps?: boolean;
    isPrivate?: boolean;
  } = {
    updatedAt: new Date(),
  };

  if (input.displayName !== undefined) {
    updateData.displayName = input.displayName;
  }
  if (input.bio !== undefined) {
    updateData.bio = input.bio;
  }
  if (input.avatarUrl !== undefined) {
    updateData.avatarUrl = input.avatarUrl;
  }
  if (input.showApps !== undefined) {
    updateData.showApps = input.showApps;
  }
  if (input.isPrivate !== undefined) {
    updateData.isPrivate = input.isPrivate;
  }

  const [updatedProfile] = await db
    .update(profiles)
    .set(updateData)
    .where(eq(profiles.userId, userId))
    .returning();

  if (!updatedProfile) {
    throw new ServiceError(404, 'Profile not found');
  }

  return {
    message: 'Profile updated successfully',
    profile: updatedProfile,
  };
};

export const uploadAvatar = async (userId: string, avatar: string) => {
  const [updatedProfile] = await db
    .update(profiles)
    .set({
      avatarUrl: avatar,
      updatedAt: new Date(),
    })
    .where(eq(profiles.userId, userId))
    .returning();

  if (!updatedProfile) {
    throw new ServiceError(404, 'Profile not found');
  }

  return {
    message: 'Avatar uploaded successfully',
    avatarUrl: updatedProfile.avatarUrl,
  };
};

export const searchProfiles = async (query: string) => {
  const searchResults = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      bio: profiles.bio,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(sql`${users.username} ILIKE ${`%${query}%`} OR ${profiles.displayName} ILIKE ${`%${query}%`}`)
    .limit(20);

  return { users: searchResults };
};

export const getLikedProfiles = async (userId: string) => {
  const likedProfiles = await db
    .select({
      id: profiles.id,
      userId: users.id,
      username: users.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      bio: profiles.bio,
    })
    .from(likes)
    .innerJoin(profiles, eq(likes.profileId, profiles.id))
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(eq(likes.userId, userId))
    .orderBy(likes.createdAt);

  return { profiles: likedProfiles };
};

export const getProfileLinks = async (userId: string) => {
  const links = await db
    .select()
    .from(profileLinks)
    .where(eq(profileLinks.userId, userId))
    .orderBy(profileLinks.sortOrder, profileLinks.createdAt);

  return { links };
};

type ProfileLinkInput = {
  platform: string;
  url: string;
  label?: string;
  sortOrder?: number;
};

export const createProfileLink = async (userId: string, input: ProfileLinkInput) => {
  const [inserted] = await db
    .insert(profileLinks)
    .values({
      userId,
      platform: input.platform,
      url: input.url,
      label: input.label || input.platform,
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : 0,
    })
    .returning();

  return { link: inserted };
};

type UpdateProfileLinkInput = {
  platform?: string;
  url?: string;
  label?: string;
  sortOrder?: number;
};

export const updateProfileLink = async (userId: string, linkId: string, input: UpdateProfileLinkInput) => {
  const [existing] = await db.select().from(profileLinks).where(eq(profileLinks.id, linkId)).limit(1);

  if (!existing || existing.userId !== userId) {
    throw new ServiceError(404, 'Link not found');
  }

  const [updated] = await db
    .update(profileLinks)
    .set({
      platform: input.platform ?? existing.platform,
      url: input.url ?? existing.url,
      label: input.label ?? existing.label,
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : existing.sortOrder,
    })
    .where(eq(profileLinks.id, linkId))
    .returning();

  return { link: updated };
};

export const deleteProfileLink = async (userId: string, linkId: string) => {
  const [existing] = await db.select().from(profileLinks).where(eq(profileLinks.id, linkId)).limit(1);

  if (!existing || existing.userId !== userId) {
    throw new ServiceError(404, 'Link not found');
  }

  await db.delete(profileLinks).where(eq(profileLinks.id, linkId));
  return { message: 'Link removed' };
};
