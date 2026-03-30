import { and, asc, desc, eq, gte, inArray, ne, notInArray, or, sql } from 'drizzle-orm';
import {
  appCommentLikes,
  appComments,
  appStatistics,
  appsCatalog,
  follows,
  installedApps,
  notifications,
  profiles,
  users,
} from '../../shared/schema';
import { CURATED_APP_GROUPS, CURATED_APPS } from '../data/curatedAppsCatalog';
import { db } from '../db';
import { ServiceError } from '../lib/serviceError';
import { createNotification } from './notificationService';

type SyncAppInput = {
  packageName: string;
  appName: string;
  appIcon?: string | null;
  platform: string;
};

type SelectedAppInput = SyncAppInput & {
  isVisible?: boolean;
};

type BulkVisibilityInput = {
  packageName: string;
  isVisible: boolean;
};

type CommentInput = {
  message?: string;
  body?: string;
  parentId?: string | null;
};

const TRENDING_THRESHOLD = 3;
const TRENDING_WINDOW_HOURS = 24;
let curatedCatalogSeedPromise: Promise<void> | null = null;

export const ensureCuratedCatalogSeeded = async () => {
  if (!curatedCatalogSeedPromise) {
    curatedCatalogSeedPromise = (async () => {
      for (const app of CURATED_APPS) {
        const [existing] = await db
          .select()
          .from(appsCatalog)
          .where(eq(appsCatalog.packageName, app.packageName))
          .limit(1);

        if (existing) {
          const shouldUpdate =
            existing.displayName !== app.displayName ||
            (existing.category ?? null) !== (app.category ?? null) ||
            (existing.description ?? null) !== (app.description ?? null) ||
            (existing.storeUrl ?? null) !== (app.storeUrl ?? null) ||
            (existing.iconUrl ?? null) !== (app.iconUrl ?? null) ||
            (existing.developer ?? null) !== (app.developer ?? null);

          if (shouldUpdate) {
            await db
              .update(appsCatalog)
              .set({
                displayName: app.displayName,
                category: app.category,
                description: app.description,
                storeUrl: app.storeUrl ?? null,
                iconUrl: app.iconUrl ?? null,
                developer: app.developer,
                platform: app.platform ?? existing.platform ?? 'android',
                updatedAt: new Date(),
              })
              .where(eq(appsCatalog.packageName, app.packageName));
          }

          continue;
        }

        await db.insert(appsCatalog).values({
          packageName: app.packageName,
          displayName: app.displayName,
          category: app.category,
          description: app.description,
          storeUrl: app.storeUrl ?? null,
          iconUrl: app.iconUrl ?? null,
          developer: app.developer,
          platform: app.platform ?? 'android',
        });
      }
    })().catch((error) => {
      curatedCatalogSeedPromise = null;
      throw error;
    });
  }

  return curatedCatalogSeedPromise;
};

const ensureCatalogMetadataFromApp = async (app: SyncAppInput) => {
  const [existing] = await db
    .select()
    .from(appsCatalog)
    .where(eq(appsCatalog.packageName, app.packageName))
    .limit(1);

  if (existing) {
    const normalizedName = app.appName?.trim() || existing.displayName;
    const normalizedIcon = app.appIcon || existing.iconUrl || null;
    const shouldUpdate =
      existing.displayName !== normalizedName ||
      (existing.iconUrl ?? null) !== normalizedIcon ||
      existing.platform !== app.platform;

    if (shouldUpdate) {
      await db
        .update(appsCatalog)
        .set({
          displayName: normalizedName,
          iconUrl: normalizedIcon,
          platform: app.platform,
          updatedAt: new Date(),
        })
        .where(eq(appsCatalog.packageName, app.packageName));
    }

    return;
  }

  await db.insert(appsCatalog).values({
    packageName: app.packageName,
    displayName: app.appName || app.packageName,
    iconUrl: app.appIcon || null,
    platform: app.platform || 'android',
  });
};

async function ensureCatalogEntry(packageName: string) {
  await ensureCuratedCatalogSeeded();

  const [existing] = await db.select().from(appsCatalog).where(eq(appsCatalog.packageName, packageName)).limit(1);

  if (existing) {
    return existing;
  }

  const [installedMeta] = await db
    .select({
      appName: installedApps.appName,
      appIcon: installedApps.appIcon,
      platform: installedApps.platform,
    })
    .from(installedApps)
    .where(eq(installedApps.packageName, packageName))
    .limit(1);

  if (!installedMeta) {
    return null;
  }

  const [inserted] = await db
    .insert(appsCatalog)
    .values({
      packageName,
      displayName: installedMeta.appName || packageName,
      iconUrl: installedMeta.appIcon || null,
      platform: installedMeta.platform || 'android',
    })
    .returning();

  return inserted;
}

const getAccessibleUserIds = async (viewerId: string) => {
  const followingRows = await db
    .select({ userId: follows.followingId })
    .from(follows)
    .where(eq(follows.followerId, viewerId));

  return Array.from(new Set([viewerId, ...followingRows.map((row) => row.userId)]));
};

export async function getTrendingApps(limit = 50) {
  const since = new Date(Date.now() - TRENDING_WINDOW_HOURS * 60 * 60 * 1000);
  const rows = await db
    .select({
      packageName: installedApps.packageName,
      appName: installedApps.appName,
      appIcon: installedApps.appIcon,
      platform: sql<string>`max(${installedApps.platform})`,
      category: appsCatalog.category,
      installCount: sql<number>`count(*)::int`,
    })
    .from(installedApps)
    .innerJoin(profiles, eq(installedApps.userId, profiles.userId))
    .leftJoin(appsCatalog, eq(appsCatalog.packageName, installedApps.packageName))
    .where(and(eq(installedApps.isVisible, true), eq(profiles.isPrivate, false), gte(installedApps.installedAt, since)))
    .groupBy(installedApps.packageName, installedApps.appName, installedApps.appIcon, appsCatalog.category)
    .having(sql`count(*) >= ${TRENDING_THRESHOLD}`)
    .orderBy(desc(sql`count(*)`))
    .limit(limit);

  return rows.map((row) => ({
    ...row,
    isTrending: row.installCount >= TRENDING_THRESHOLD,
  }));
}

function mapTrendingToRecommendations(
  trending: Array<{
    packageName: string;
    appName: string;
    appIcon: string | null;
    platform: string;
    installCount?: number;
  }>
) {
  return trending.map((app) => ({
    packageName: app.packageName,
    appName: app.appName,
    appIcon: app.appIcon,
    platform: app.platform,
    sharedCount: app.installCount ?? 0,
    matchScore: 0,
    reason: 'Popular right now',
    sharedUsers: [],
  }));
}

const notifyFollowersOfNewAppVisibility = async (
  userId: string,
  apps: Array<{
    id: string;
    packageName: string;
    appName: string;
    platform: string;
  }>
) => {
  if (apps.length === 0) {
    return;
  }

  const followers = await db.select().from(follows).where(eq(follows.followingId, userId));

  for (const app of apps) {
    for (const follower of followers) {
      const metadata = JSON.stringify({
        appName: app.appName,
        packageName: app.packageName,
        platform: app.platform,
      });

      await createNotification({
        userId: follower.followerId,
        type: 'new_app',
        content: `installed ${app.appName}`,
        relatedUserId: userId,
        relatedAppId: app.id,
        metadata,
      });
    }

    if (followers.length > 0) {
      await db
        .update(installedApps)
        .set({
          discoverCount: sql`${installedApps.discoverCount} + ${followers.length}`,
        })
        .where(eq(installedApps.id, app.id));
    }
  }
};

export const syncInstalledApps = async (userId: string, apps: SyncAppInput[]) => {
  const existingApps = await db.select().from(installedApps).where(eq(installedApps.userId, userId));
  const existingByPackage = new Map(existingApps.map((app) => [app.packageName, app]));
  const createdApps: Array<typeof installedApps.$inferSelect> = [];
  const updatedApps: Array<typeof installedApps.$inferSelect> = [];
  const nowVisibleApps: Array<typeof installedApps.$inferSelect> = [];

  for (const app of apps as SelectedAppInput[]) {
    await ensureCatalogMetadataFromApp(app);
    const existingApp = existingByPackage.get(app.packageName);

    if (!existingApp) {
      const [created] = await db
        .insert(installedApps)
        .values({
          userId,
          packageName: app.packageName,
          appName: app.appName,
          appIcon: app.appIcon || null,
          platform: app.platform,
          isVisible: app.isVisible ?? false,
        })
        .returning();

      createdApps.push(created);
      existingByPackage.set(app.packageName, created);

      if (created.isVisible) {
        nowVisibleApps.push(created);
      }

      continue;
    }

    const nextVisibility = typeof app.isVisible === 'boolean' ? app.isVisible : existingApp.isVisible;
    const needsUpdate =
      existingApp.appName !== app.appName ||
      (existingApp.appIcon ?? null) !== (app.appIcon ?? null) ||
      existingApp.platform !== app.platform ||
      existingApp.isVisible !== nextVisibility;

    if (!needsUpdate) {
      continue;
    }

    const [updated] = await db
      .update(installedApps)
      .set({
        appName: app.appName,
        appIcon: app.appIcon || null,
        platform: app.platform,
        isVisible: nextVisibility,
      })
      .where(and(eq(installedApps.userId, userId), eq(installedApps.packageName, app.packageName)))
      .returning();

    updatedApps.push(updated);
    existingByPackage.set(app.packageName, updated);

    if (nextVisibility && !existingApp.isVisible) {
      nowVisibleApps.push(updated);
    }
  }

  if (nowVisibleApps.length > 0) {
    await notifyFollowersOfNewAppVisibility(userId, nowVisibleApps);
  }

  const currentApps = await db
    .select()
    .from(installedApps)
    .where(eq(installedApps.userId, userId))
    .orderBy(desc(installedApps.isVisible), asc(installedApps.appName));

  return {
    message: 'Apps saved successfully',
    apps: currentApps,
    newApps: createdApps.map((app) => ({
      packageName: app.packageName,
      appName: app.appName,
      appIcon: app.appIcon,
      platform: app.platform,
    })),
    newAppsCount: createdApps.length,
    updatedCount: updatedApps.length,
  };
};

export const getRecommendedApps = async (viewerId: string) => {
  const viewerApps = await db
    .select({ packageName: installedApps.packageName })
    .from(installedApps)
    .where(and(eq(installedApps.userId, viewerId), eq(installedApps.isVisible, true)));

  if (viewerApps.length === 0) {
    const fallback = await getTrendingApps(10);
    return { apps: mapTrendingToRecommendations(fallback), fallbackUsed: true };
  }

  const viewerPackageNames = viewerApps.map((row) => row.packageName);
  const accessibleUserIds = await getAccessibleUserIds(viewerId);
  const accessibleCondition = or(eq(profiles.isPrivate, false), inArray(installedApps.userId, accessibleUserIds));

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
        accessibleCondition
      )
    )
    .groupBy(installedApps.userId)
    .orderBy(desc(sql`count(*)`))
    .limit(100);

  if (overlapRows.length === 0) {
    const fallback = await getTrendingApps(10);
    return { apps: mapTrendingToRecommendations(fallback), fallbackUsed: true };
  }

  const overlapMap = new Map(overlapRows.map((row) => [row.userId, row.overlapCount]));
  const similarUserIds = overlapRows.map((row) => row.userId);

  const recommendedRaw = await db
    .select({
      packageName: installedApps.packageName,
      appName: installedApps.appName,
      appIcon: installedApps.appIcon,
      platform: installedApps.platform,
      userId: installedApps.userId,
    })
    .from(installedApps)
    .where(
      and(
        eq(installedApps.isVisible, true),
        inArray(installedApps.userId, similarUserIds),
        notInArray(installedApps.packageName, viewerPackageNames)
      )
    );

  if (recommendedRaw.length === 0) {
    const fallback = await getTrendingApps(10);
    return { apps: mapTrendingToRecommendations(fallback), fallbackUsed: true };
  }

  const recommendationMap = new Map<
    string,
    {
      packageName: string;
      appName: string;
      appIcon: string | null;
      platform: string;
      userIds: Set<string>;
      score: number;
    }
  >();

  recommendedRaw.forEach((row) => {
    const existing = recommendationMap.get(row.packageName) ?? {
      packageName: row.packageName,
      appName: row.appName,
      appIcon: row.appIcon,
      platform: row.platform,
      userIds: new Set<string>(),
      score: 0,
    };

    existing.userIds.add(row.userId);
    existing.score += overlapMap.get(row.userId) ?? 1;
    recommendationMap.set(row.packageName, existing);
  });

  const sorted = Array.from(recommendationMap.values()).sort((a, b) => b.score - a.score).slice(0, 12);

  const sampleUserIds = Array.from(new Set(sorted.flatMap((entry) => Array.from(entry.userIds).slice(0, 3))));
  let sampleMap = new Map<string, { id: string; username: string; displayName: string; avatarUrl: string | null }>();

  if (sampleUserIds.length > 0) {
    const sampleUsers = await db
      .select({
        id: users.id,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(users)
      .innerJoin(profiles, eq(users.id, profiles.userId))
      .where(inArray(users.id, sampleUserIds));

    sampleMap = new Map(sampleUsers.map((user) => [user.id, user]));
  }

  const myAppCount = viewerPackageNames.length || 1;

  const payload = sorted.map((entry) => {
    const userList = Array.from(entry.userIds);
    const bestOverlap = userList.reduce((max, id) => Math.max(max, overlapMap.get(id) ?? 0), 0);
    const matchScore = Math.min(100, Math.round((bestOverlap / myAppCount) * 100));
    const sharedUsers = userList
      .slice(0, 3)
      .map((id) => sampleMap.get(id))
      .filter(Boolean);

    const reason = sharedUsers[0]?.displayName
      ? `${sharedUsers[0].displayName} also uses this`
      : `${entry.userIds.size} similar people use this`;

    return {
      packageName: entry.packageName,
      appName: entry.appName,
      appIcon: entry.appIcon,
      platform: entry.platform,
      sharedCount: entry.userIds.size,
      matchScore,
      reason,
      sharedUsers,
    };
  });

  return { apps: payload, fallbackUsed: false };
};

const getCatalogSelectionMap = async (userId: string, packageNames: string[]) => {
  if (packageNames.length === 0) {
    return new Map<string, { packageName: string; isVisible: boolean }>();
  }

  const rows = await db
    .select({
      packageName: installedApps.packageName,
      isVisible: installedApps.isVisible,
    })
    .from(installedApps)
    .where(and(eq(installedApps.userId, userId), inArray(installedApps.packageName, packageNames)));

  return new Map(rows.map((row) => [row.packageName, row]));
};

const mapCatalogApp = (
  row: typeof appsCatalog.$inferSelect,
  selectionMap: Map<string, { packageName: string; isVisible: boolean }>
) => {
  const selection = selectionMap.get(row.packageName);

  return {
    packageName: row.packageName,
    appName: row.displayName,
    displayName: row.displayName,
    appIcon: row.iconUrl,
    iconUrl: row.iconUrl,
    category: row.category,
    description: row.description,
    storeUrl: row.storeUrl,
    developer: row.developer,
    platform: row.platform,
    isSelected: Boolean(selection),
    isVisible: selection?.isVisible ?? false,
  };
};

export const getFeaturedCatalogApps = async (userId: string, limitPerGroup = 8) => {
  await ensureCuratedCatalogSeeded();

  const packageNames = Array.from(new Set(CURATED_APP_GROUPS.flatMap((group) => group.packageNames)));
  const rows = await db.select().from(appsCatalog).where(inArray(appsCatalog.packageName, packageNames));
  const rowMap = new Map(rows.map((row) => [row.packageName, row]));
  const selectionMap = await getCatalogSelectionMap(userId, packageNames);

  const groups = CURATED_APP_GROUPS.map((group) => ({
    key: group.key,
    title: group.title,
    subtitle: group.subtitle,
    apps: group.packageNames
      .map((packageName) => rowMap.get(packageName))
      .filter((row): row is typeof appsCatalog.$inferSelect => Boolean(row))
      .slice(0, limitPerGroup)
      .map((row) => mapCatalogApp(row, selectionMap)),
  })).filter((group) => group.apps.length > 0);

  return { groups };
};

export const searchCatalogApps = async (q: string, limit: number, userId: string) => {
  await ensureCuratedCatalogSeeded();

  const term = q.trim().toLowerCase();
  if (!term) {
    return { apps: [] };
  }

  const pattern = `%${term}%`;
  const rows = await db
    .select()
    .from(appsCatalog)
    .where(
      or(
        sql`lower(${appsCatalog.displayName}) LIKE ${pattern}`,
        sql`lower(coalesce(${appsCatalog.category}, '')) LIKE ${pattern}`,
        sql`lower(coalesce(${appsCatalog.developer}, '')) LIKE ${pattern}`
      )
    )
    .orderBy(asc(appsCatalog.displayName))
    .limit(limit);

  const selectionMap = await getCatalogSelectionMap(
    userId,
    rows.map((row) => row.packageName)
  );

  return {
    apps: rows.map((row) => mapCatalogApp(row, selectionMap)),
  };
};

export const getAppCatalogDetails = async (packageName: string, viewerId: string) => {
  const catalogEntry = await ensureCatalogEntry(packageName);
  if (!catalogEntry) {
    throw new ServiceError(404, 'App not found');
  }

  const [statsRow] = await db.select().from(appStatistics).where(eq(appStatistics.appId, catalogEntry.id)).limit(1);

  let visibleInstallCount = statsRow?.visibleInstallCount ?? 0;
  let totalInstallCount = statsRow?.totalInstallCount ?? 0;

  if (!statsRow) {
    const [visible] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(installedApps)
      .where(and(eq(installedApps.packageName, packageName), eq(installedApps.isVisible, true)));

    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(installedApps)
      .where(eq(installedApps.packageName, packageName));

    visibleInstallCount = Number(visible?.count ?? 0);
    totalInstallCount = Number(total?.count ?? 0);
  }

  const followingRows = await db.select({ id: follows.followingId }).from(follows).where(eq(follows.followerId, viewerId));
  const allowedIds = new Set<string>([viewerId, ...followingRows.map((row) => row.id)]);

  const usersWithAppRaw = await db
    .select({
      userId: users.id,
      username: users.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(installedApps)
    .innerJoin(users, eq(installedApps.userId, users.id))
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .where(and(eq(installedApps.packageName, packageName), eq(installedApps.isVisible, true)));

  const usersWithApp = usersWithAppRaw.filter((item) => allowedIds.has(item.userId)).slice(0, 20);
  const friendsCount = usersWithAppRaw.filter((item) => allowedIds.has(item.userId)).length;
  const isTrending = visibleInstallCount >= TRENDING_THRESHOLD;

  const comments = await db
    .select({
      id: appComments.id,
      body: appComments.body,
      createdAt: appComments.createdAt,
      parentId: appComments.parentId,
      likesCount: sql<number>`(
        select count(*)::int from ${appCommentLikes}
        where ${appCommentLikes.commentId} = ${appComments.id}
      )`,
      likedByViewer: sql<boolean>`exists(
        select 1 from ${appCommentLikes}
        where ${appCommentLikes.commentId} = ${appComments.id}
        and ${appCommentLikes.userId} = ${viewerId}
      )`,
      user: {
        id: users.id,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      },
    })
    .from(appComments)
    .innerJoin(users, eq(appComments.userId, users.id))
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(appComments.appId, catalogEntry.id))
    .orderBy(desc(appComments.createdAt))
    .limit(20);

  return {
    app: {
      id: catalogEntry.id,
      packageName: catalogEntry.packageName,
      displayName: catalogEntry.displayName,
      category: catalogEntry.category,
      description: catalogEntry.description,
      storeUrl: catalogEntry.storeUrl,
      iconUrl: catalogEntry.iconUrl,
      developer: catalogEntry.developer,
      platform: catalogEntry.platform,
    },
    stats: {
      visibleInstallCount,
      totalInstallCount,
      isTrending,
      friendsCount,
    },
    users: usersWithApp,
    comments,
  };
};

export const getAppComments = async (packageName: string, viewerId: string, limit: number) => {
  const catalogEntry = await ensureCatalogEntry(packageName);
  if (!catalogEntry) {
    throw new ServiceError(404, 'App not found');
  }

  const comments = await db
    .select({
      id: appComments.id,
      body: appComments.body,
      createdAt: appComments.createdAt,
      parentId: appComments.parentId,
      likesCount: sql<number>`(
        select count(*)::int from ${appCommentLikes}
        where ${appCommentLikes.commentId} = ${appComments.id}
      )`,
      likedByViewer: sql<boolean>`exists(
        select 1 from ${appCommentLikes}
        where ${appCommentLikes.commentId} = ${appComments.id}
        and ${appCommentLikes.userId} = ${viewerId}
      )`,
      user: {
        id: users.id,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      },
    })
    .from(appComments)
    .innerJoin(users, eq(appComments.userId, users.id))
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(appComments.appId, catalogEntry.id))
    .orderBy(desc(appComments.createdAt))
    .limit(limit);

  return { comments };
};

export const createAppComment = async (packageName: string, userId: string, input: CommentInput) => {
  const normalizedMessage = typeof input.message === 'string' ? input.message : input.body;

  if (!normalizedMessage || typeof normalizedMessage !== 'string' || normalizedMessage.trim().length < 2) {
    throw new ServiceError(400, 'Comment must be at least 2 characters');
  }

  const catalogEntry = await ensureCatalogEntry(packageName);
  if (!catalogEntry) {
    throw new ServiceError(404, 'App not found');
  }

  if (input.parentId) {
    const [parentComment] = await db.select().from(appComments).where(eq(appComments.id, input.parentId)).limit(1);

    if (!parentComment || parentComment.appId !== catalogEntry.id) {
      throw new ServiceError(400, 'Invalid parent comment');
    }
  }

  const [newComment] = await db
    .insert(appComments)
    .values({
      appId: catalogEntry.id,
      userId,
      body: normalizedMessage.trim(),
      parentId: input.parentId || null,
    })
    .returning();

  const [author] = await db
    .select({
      username: users.username,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(users)
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);

  return {
    comment: {
      id: newComment.id,
      body: newComment.body,
      createdAt: newComment.createdAt,
      parentId: newComment.parentId,
      user: {
        id: userId,
        username: author?.username,
        displayName: author?.displayName,
        avatarUrl: author?.avatarUrl,
      },
    },
  };
};

const assertCommentBelongsToApp = async (packageName: string, commentId: string) => {
  const catalogEntry = await ensureCatalogEntry(packageName);
  if (!catalogEntry) {
    throw new ServiceError(404, 'App not found');
  }

  const [comment] = await db.select().from(appComments).where(eq(appComments.id, commentId)).limit(1);

  if (!comment || comment.appId !== catalogEntry.id) {
    throw new ServiceError(404, 'Comment not found');
  }
};

export const likeAppComment = async (packageName: string, commentId: string, userId: string) => {
  await assertCommentBelongsToApp(packageName, commentId);

  const existing = await db
    .select()
    .from(appCommentLikes)
    .where(and(eq(appCommentLikes.commentId, commentId), eq(appCommentLikes.userId, userId)))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(appCommentLikes).values({
      commentId,
      userId,
    });
  }

  return { message: 'Liked comment' };
};

export const unlikeAppComment = async (packageName: string, commentId: string, userId: string) => {
  await assertCommentBelongsToApp(packageName, commentId);

  await db
    .delete(appCommentLikes)
    .where(and(eq(appCommentLikes.commentId, commentId), eq(appCommentLikes.userId, userId)));

  return { message: 'Like removed' };
};

export const getMyApps = async (userId: string) => {
  const apps = await db
    .select()
    .from(installedApps)
    .where(eq(installedApps.userId, userId))
    .orderBy(desc(installedApps.isVisible), asc(installedApps.appName), desc(installedApps.installedAt));
  return { apps };
};

export const updateAppVisibility = async (userId: string, appId: string, isVisible: boolean) => {
  const [existingApp] = await db
    .select()
    .from(installedApps)
    .where(and(eq(installedApps.id, appId), eq(installedApps.userId, userId)))
    .limit(1);

  if (!existingApp) {
    throw new ServiceError(404, 'App not found');
  }

  const [updatedApp] = await db
    .update(installedApps)
    .set({ isVisible })
    .where(and(eq(installedApps.id, appId), eq(installedApps.userId, userId)))
    .returning();

  if (!updatedApp) {
    throw new ServiceError(404, 'App not found');
  }

  if (isVisible && !existingApp.isVisible) {
    await notifyFollowersOfNewAppVisibility(userId, [updatedApp]);
  }

  return {
    message: 'App visibility updated',
    app: updatedApp,
  };
};

export const bulkUpdateAppVisibility = async (userId: string, updates: BulkVisibilityInput[]) => {
  const updatedApps: Array<typeof installedApps.$inferSelect> = [];
  const nowVisibleApps: Array<typeof installedApps.$inferSelect> = [];

  for (const update of updates) {
    const [app] = await db
      .select()
      .from(installedApps)
      .where(and(eq(installedApps.userId, userId), eq(installedApps.packageName, update.packageName)));

    if (!app) {
      continue;
    }

    const [updatedApp] = await db
      .update(installedApps)
      .set({ isVisible: update.isVisible })
      .where(and(eq(installedApps.userId, userId), eq(installedApps.packageName, update.packageName)))
      .returning();

    updatedApps.push(updatedApp);

    if (update.isVisible && !app.isVisible) {
      nowVisibleApps.push(updatedApp);
    }
  }

  if (nowVisibleApps.length > 0) {
    await notifyFollowersOfNewAppVisibility(userId, nowVisibleApps);
  }

  return {
    message: 'Apps visibility updated',
    updatedCount: updatedApps.length,
    apps: updatedApps,
  };
};

export const getTrendingAppsPayload = async (limit: number) => {
  return { apps: await getTrendingApps(limit) };
};

export const searchUsersByApp = async (packageName: string, limit: number) => {
  const usersWithApp = await db
    .select({
      user: users,
      profile: profiles,
    })
    .from(installedApps)
    .innerJoin(users, eq(installedApps.userId, users.id))
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .where(and(eq(installedApps.packageName, packageName), eq(installedApps.isVisible, true), eq(profiles.isPrivate, false)))
    .orderBy(desc(installedApps.installedAt), asc(users.username))
    .limit(limit);

  return {
    users: usersWithApp.map(({ user, profile }) => ({
      userId: user.id,
      username: user.username,
      displayName: profile.displayName,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
    })),
  };
};

export const searchApps = async (q: string, limit: number, viewerId: string) => {
  if (!q) {
    return { apps: [] };
  }

  const pattern = `%${q.toLowerCase()}%`;
  const accessibleUserIds = await getAccessibleUserIds(viewerId);

  const results = await db
    .select({
      packageName: installedApps.packageName,
      appName: installedApps.appName,
      appIcon: installedApps.appIcon,
      platform: sql<string>`max(${installedApps.platform})`,
      category: appsCatalog.category,
      installCount: sql<number>`count(*)::int`,
    })
    .from(installedApps)
    .innerJoin(profiles, eq(installedApps.userId, profiles.userId))
    .leftJoin(appsCatalog, eq(appsCatalog.packageName, installedApps.packageName))
    .where(
      and(
        eq(installedApps.isVisible, true),
        or(eq(profiles.isPrivate, false), inArray(installedApps.userId, accessibleUserIds)),
        or(
          sql`lower(${installedApps.appName}) LIKE ${pattern}`,
          sql`lower(${installedApps.packageName}) LIKE ${pattern}`
        )
      )
    )
    .groupBy(installedApps.packageName, installedApps.appName, installedApps.appIcon, appsCatalog.category)
    .orderBy(desc(sql`count(*)`))
    .limit(limit);

  return { apps: results };
};
